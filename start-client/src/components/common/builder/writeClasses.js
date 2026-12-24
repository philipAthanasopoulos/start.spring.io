import { findKey } from '../../utils/PrimaryKey'
import { hasController } from './controllers'

// What the choices for data access add to the classes of the first entity, as
// the generator writes it. What they add is «marked».
export default function writeClasses({
  architecture,
  domainClassDescriptions = [],
  isTransactional,
  locking,
  hasCache,
}) {
  const entity = domainClassDescriptions.find(({ className }) => className)
  if (!entity) return []
  const { className: cls } = entity
  const key = findKey(entity.fields)
  const id = `${key ? key.classType.split('.').pop() : 'Long'} id`
  const isMvc = architecture === 'MVC'
  const hasVersion = locking === 'OPTIMISTIC'
  return [
    (hasCache || hasVersion) && {
      name: `${cls}.java`,
      code: `${hasCache ? '«@Cacheable»\n' : ''}public class ${cls} {${
        hasVersion ? '\n  «@Version»\n  private Long version;' : ''
      }`,
    },
    isTransactional &&
      (isMvc ? entity.generateRestController : hasController(entity)) && {
        name: `${cls}${isMvc ? 'Controller' : 'Service'}.java`,
        code: `«@Transactional»\npublic ${cls} update${cls}(\n    ${
          isMvc ? '@RequestBody ' : ''
        }${cls} ${cls.toLowerCase()},\n    ${
          isMvc ? '@PathVariable ' : ''
        }${id})`,
      },
    locking === 'PESSIMISTIC' && {
      name: `${cls}Repository.java`,
      code: `«@Lock»(LockModeType.PESSIMISTIC_WRITE)\nOptional<${cls}> findByIdForUpdate(\n    @Param("id") ${id});`,
    },
  ].filter(Boolean)
}
