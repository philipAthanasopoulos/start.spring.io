import { findKey } from '../../utils/PrimaryKey'
import { getLocking, isInMongo } from './databases'
import { getDtoFields, getDtoName } from './dtos'
import { getLinkFields, getLinkKey, getLinks } from './links'
import { hasTools, mcpServer } from './mcpTools'

// What would keep the generated project from building or starting. Every rule
// was found by generating and building a project with such a name.

export const keywords = new Set(
  (
    'abstract assert boolean break byte case catch char class const continue ' +
    'default do double else enum extends false final finally float for goto ' +
    'if implements import instanceof int interface long native new null ' +
    'package private protected public return short static strictfp super ' +
    'switch synchronized this throw throws transient true try void volatile ' +
    'while'
  ).split(' ')
)

// The generated classes use these names themselves.
const taken = new Set(
  'Controller Entity List Model Override Repository Service String Table'.split(
    ' '
  )
)

// Names that no entity can have, whatever is chosen. The generated code has a
// variable with the name in lower case.
export const isReserved = name =>
  taken.has(name) ||
  name.toLowerCase() === 'id' ||
  keywords.has(name.toLowerCase())

const takenByLock = {
  NONE: [],
  OPTIMISTIC: ['Version'],
  PESSIMISTIC: ['Lock', 'Optional', 'Param', 'Query'],
}

const takenByMongo = new Set(
  'Document DocumentReference Indexed Mongo ReadOnlyProperty'.split(' ')
)

// The types of a key by which MongoDB finds a record that another one links to
const mongoLinkTypes = new Set(
  (
    'BigDecimal Boolean Byte Character Double Float Instant Integer Long ' +
    'Short String UUID'
  ).split(' ')
)

// The classes that an entity can get, by the ends of their names
const classEnds = [
  '',
  'Repository',
  'Service',
  'Controller',
  'WebController',
  'GraphQlController',
  'McpService',
]

// Every record has methods with these names already.
const takenInRecords = new Set(
  'clone finalize getClass hashCode notify notifyAll toString wait'.split(' ')
)

// The types of a GraphQL schema, and what its controllers import.
const takenByGraphQl = new Set(
  (
    'Argument BigDecimal BigInteger Boolean Date Float Instant Int LocalDate ' +
    'LocalDateTime LocalTime Long Mutation MutationMapping Query ' +
    'QueryMapping Subscription ZonedDateTime'
  ).split(' ')
)

const isGraphQlName = name => /^(?!__)[_A-Za-z]\w*$/.test(name)
const notForGraphQl =
  'GraphQL only allows the letters a to z, numbers and underscores.'

const isName = name => /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(name)
const notAName = 'Use only letters and numbers, and start with a letter.'
const inUse = name => `Java or Spring already uses “${name}”. Try another name.`

// Two names that end up as the same getter.
const toGetter = name => name[0].toUpperCase() + name.slice(1)

const hasType = (fields, name) =>
  fields.some(({ classType }) => classType?.split('.').pop() === name)

const findInName = (
  entity,
  others,
  { locking, hasMcp, isDocument, isTarget }
) => {
  const { className, fields } = entity
  if (!className) {
    // The generator leaves out an entity that has not been started.
    return fields.some(({ fieldName }) => fieldName && fieldName !== 'id')
      ? 'Give this entity a name.'
      : ''
  }
  if (!isName(className)) return notAName
  const isGraphQl = entity.generateGraphQlController
  if (isGraphQl && !isGraphQlName(className)) return notForGraphQl
  // The schema has these types for the entities themselves.
  const owner = others.find(
    other =>
      isGraphQl &&
      other.generateGraphQlController &&
      ['Input', 'Key'].some(end => `${other.className}${end}` === className)
  )
  if (owner)
    return `The GraphQL API already uses “${className}” for ${owner.className}.`
  const lower = className.toLowerCase()
  if (
    isReserved(className) ||
    takenByLock[locking].includes(className) ||
    (hasMcp && hasTools(entity) && className === 'Component') ||
    (isDocument && takenByMongo.has(className)) ||
    (!isDocument &&
      className === 'Column' &&
      fields.some(({ unique }) => unique)) ||
    (isGraphQl && takenByGraphQl.has(className)) ||
    hasType(fields, className)
  )
    return inUse(className)
  if (isDocument && isTarget && className.includes('_'))
    return 'MongoDB can’t link to a name with an underscore.'
  if (others.some(other => other.className?.toLowerCase() === lower))
    return 'Another entity has this name.'
  if (!findKey(fields))
    return 'Choose a primary key, with the key next to a field.'
  return ''
}

const findInField = (
  field,
  before,
  entity,
  { locking, isDocument, isTarget }
) => {
  const { className, fields } = entity
  const { fieldName, classType } = field
  if (!fieldName)
    return className && field === findKey(fields)
      ? 'Give the primary key a name, like “id”.'
      : ''
  if (!isName(fieldName)) return notAName
  if (keywords.has(fieldName)) return inUse(fieldName)
  if (entity.generateGraphQlController && !isGraphQlName(fieldName))
    return notForGraphQl
  if (
    before.some(
      other =>
        other.fieldName && toGetter(other.fieldName) === toGetter(fieldName)
    )
  )
    return 'Another field has this name.'
  if (locking === 'OPTIMISTIC' && toGetter(fieldName) === 'Version')
    return 'Optimistic locking already adds a field with this name.'
  if (!classType) return 'Choose a type for this field.'
  return isDocument &&
    isTarget &&
    field === findKey(fields) &&
    !mongoLinkTypes.has(classType.split('.').pop())
    ? 'MongoDB can’t link to a key of this type. Try Long, String or UUID.'
    : ''
}

const findInDto = (dto, entity, values, names) => {
  const name = getDtoName(entity, dto)
  const fields = getDtoFields(entity, dto, values)
  const isTaken = other => other.toLowerCase() === name.toLowerCase()
  const findName = () => {
    if (!name) return 'Give this DTO a name.'
    if (!isName(name)) return notAName
    if (taken.has(name) || keywords.has(name) || hasType(entity.fields, name))
      return inUse(name)
    return names.filter(isTaken).length > 1
      ? 'Another class has this name.'
      : ''
  }
  const methods = fields.filter(field => takenInRecords.has(field))
  return {
    name: findName(),
    fields:
      (fields.length === 0 && 'Choose at least one field.') ||
      (methods.length > 0 &&
        `Java doesn’t allow “${methods[0]}” in a DTO. Leave it out, or give the field another name.`) ||
      '',
  }
}

export default values => {
  const {
    domainClassDescriptions: entities = [],
    associationDescriptions: links = [],
    dependencies = [],
  } = values
  const locking = getLocking(values)
  const hasMcp = dependencies.includes(mcpServer)
  const getters = Object.fromEntries(
    entities.map(({ className, fields }) => [
      className,
      new Set(
        fields.flatMap(({ fieldName }) =>
          fieldName ? [toGetter(fieldName)] : []
        )
      ),
    ])
  )
  const documents = new Set(
    entities
      .filter(entity => isInMongo(entity, values))
      .map(({ className }) => className)
  )
  const finished = getLinks(values)
  const targets = new Set(finished.map(link => getLinkKey(link).target))
  // All classes of the project, to see which of them have the same name
  const classes = entities
    .filter(({ className }) => className)
    .flatMap(entity => [
      ...classEnds.map(end => `${entity.className}${end}`),
      ...(entity.dtos || []).map(dto => getDtoName(entity, dto)),
    ])
  const found = {
    entities: entities.map((entity, index) => {
      const { className, fields, dtos = [] } = entity
      const context = {
        locking,
        hasMcp,
        isDocument: documents.has(className),
        isTarget: targets.has(className),
      }
      return {
        name: findInName(
          entity,
          entities.filter((_, i) => i !== index),
          context
        ),
        fields: fields.map((field, i) =>
          findInField(field, fields.slice(0, i), entity, context)
        ),
        dtos: className
          ? dtos.map(dto => findInDto(dto, entity, values, classes))
          : [],
      }
    }),
    links: links.map(link => {
      // Unfinished ones are left out of the project.
      if (!finished.includes(link)) return ''
      const { firstClassName, secondClassName } = link
      if (documents.has(firstClassName) !== documents.has(secondClassName))
        return `${firstClassName} and ${secondClassName} are in different databases. Change that under Infrastructure.`
      // One class can't use two with the same name.
      const twice = [
        [firstClassName, secondClassName],
        [secondClassName, firstClassName],
      ].find(([name, other]) =>
        ['Repository', 'Service', 'McpService'].some(
          end => name + end === other
        )
      )
      if (twice)
        return `${twice[0]} already has a class called “${twice[1]}”. Rename one of them.`
      const { owner, name: key } = getLinkKey(link)
      const [clash] = [
        ...getLinkFields(link).filter(([entity, field]) => {
          const getter = toGetter(field)
          const isTwice = getters[entity].has(getter)
          getters[entity].add(getter)
          return isTwice
        }),
        // The database has the link in a column with this name.
        ...entities
          .filter(
            ({ className, fields }) =>
              className === owner &&
              fields.some(({ fieldName }) => fieldName === key)
          )
          .map(() => [owner, key]),
      ]
      return clash
        ? `This gives ${clash[0]} a second field called “${clash[1]}”.`
        : ''
    }),
  }
  const count = [
    ...found.entities.flatMap(({ name, fields, dtos }) => [
      name,
      ...fields,
      ...dtos.flatMap(Object.values),
    ]),
    ...found.links,
  ].filter(Boolean).length
  return { ...found, count }
}
