import { findKey } from '../../utils/PrimaryKey'
import { toTable } from '../UmlGraph/tables'
import { hasController } from './controllers'
import { isInMongo } from './databases'
import { findDto, getDtoName } from './dtos'
import { hasRest } from '../frontend/frontend'

const typeOfKey = ({ fields }) => {
  const key = findKey(fields)
  return key ? key.classType.split('.').pop() : 'Long'
}

const writeVersion = locking =>
  locking === 'OPTIMISTIC' ? '\n  «@Version»\n  private Long version;' : ''

// Like the API, which leaves the other keys to Hibernate.
const writeId = ({ fields }, strategy) => {
  const key = findKey(fields)
  const [, type] =
    key?.classType.match(/\.(Long|Integer|Short|BigInteger)$/) || []
  return !type ||
    strategy === 'AUTO' ||
    (strategy === 'IDENTITY' && type === 'BigInteger')
    ? ''
    : `\n  @Id\n  @GeneratedValue(strategy =\n    «GenerationType.${strategy}»)\n  private ${type} ${key.fieldName};`
}

const writeDocument = (entity, locking) => {
  const { className: cls } = entity
  return [
    {
      name: `${cls}.java`,
      code: `«@Document»("${toTable(
        cls
      )}")\npublic class ${cls} {${writeVersion(locking)}`,
    },
    {
      name: `${cls}Repository.java`,
      code: `public interface ${cls}Repository\n    extends «MongoRepository»<${cls}, ${typeOfKey(
        entity
      )}>`,
    },
  ]
}

const writeEntity = (entity, values) => {
  const {
    architecture,
    isTransactional,
    locking,
    idStrategy = 'AUTO',
    hasCache,
  } = values
  const { className: cls } = entity
  const id = `${typeOfKey(entity)} id`
  const isMvc = architecture === 'MVC'
  // Only controllers have the DTOs.
  const [received, returned] = ['RECEIVED', 'RETURNED'].map(use => {
    const dto = isMvc && findDto(entity, use)
    return dto ? getDtoName(entity, dto) : cls
  })
  const fields = writeId(entity, idStrategy) + writeVersion(locking)
  return [
    (hasCache || fields) && {
      name: `${cls}.java`,
      code: `${hasCache ? '«@Cacheable»\n' : ''}public class ${cls} {${fields}`,
    },
    isTransactional &&
      (isMvc ? hasRest(entity, values) : hasController(entity)) && {
        name: `${cls}${isMvc ? 'Controller' : 'Service'}.java`,
        code: `«@Transactional»\npublic ${returned} update${cls}(\n    ${
          isMvc ? '@RequestBody ' : ''
        }${received} ${received === cls ? cls.toLowerCase() : 'dto'},\n    ${
          isMvc ? '@PathVariable ' : ''
        }${id})`,
      },
    locking === 'PESSIMISTIC' && {
      name: `${cls}Repository.java`,
      code: `«@Lock»(LockModeType.PESSIMISTIC_WRITE)\nOptional<${cls}> findByIdForUpdate(\n    @Param("id") ${id});`,
    },
  ].filter(Boolean)
}

// What the choices for the databases add to the classes of the first entity in
// each, as the generator writes it. What they add is «marked».
export default function writeClasses(values) {
  const { domainClassDescriptions = [], locking } = values
  const [entity, document] = [false, true].map(inMongo =>
    domainClassDescriptions.find(
      item => item.className && isInMongo(item, values) === inMongo
    )
  )
  return [
    ...(entity ? writeEntity(entity, values) : []),
    ...(document ? writeDocument(document, locking) : []),
  ]
}
