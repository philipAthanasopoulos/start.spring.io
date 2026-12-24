import lowerFirst from 'lodash/lowerFirst'

import plural from '../UmlGraph/plural'
import kinds from '../UmlGraph/kinds'
import { findKey } from '../../utils/PrimaryKey'
import { getLocking } from './databases'
import { hasTools, mcpServer } from './mcpTools'

// What would keep the generated project from building or starting. Every rule
// was found by generating and building a project with such a name.

const keywords = new Set(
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
  'Controller Entity List Model Repository Service String Table'.split(' ')
)

const takenByLock = {
  NONE: [],
  OPTIMISTIC: ['Version'],
  PESSIMISTIC: ['Lock', 'Optional', 'Param', 'Query'],
}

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

const findInName = (entity, others, locking, hasMcp) => {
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
    taken.has(className) ||
    takenByLock[locking].includes(className) ||
    (hasMcp && hasTools(entity) && className === 'Component') ||
    (isGraphQl && takenByGraphQl.has(className)) ||
    lower === 'id' ||
    // The generated code has a variable with this name in lower case.
    keywords.has(lower) ||
    fields.some(({ classType }) => classType?.split('.').pop() === className)
  )
    return inUse(className)
  if (others.some(other => other.className?.toLowerCase() === lower))
    return 'Another entity has this name.'
  if (!findKey(fields))
    return 'Choose a primary key, with the key next to a field.'
  return ''
}

const findInField = (field, before, entity, locking) => {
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
  return classType ? '' : 'Choose a type for this field.'
}

// The field that a relationship adds to each of its entities.
const toLinkFields = ({ firstClassName, secondClassName, assotiationType }) => {
  const [first, second] = kinds[assotiationType]
  const name = (entity, many) =>
    many === '*' ? plural(lowerFirst(entity)) : lowerFirst(entity)
  return [
    [firstClassName, name(secondClassName, second)],
    [secondClassName, name(firstClassName, first)],
  ]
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
  const found = {
    entities: entities.map((entity, index) => ({
      name: findInName(
        entity,
        entities.filter((_, i) => i !== index),
        locking,
        hasMcp
      ),
      fields: entity.fields.map((field, i) =>
        findInField(field, entity.fields.slice(0, i), entity, locking)
      ),
    })),
    links: links.map(link => {
      const { firstClassName, secondClassName, assotiationType } = link
      // Unfinished ones are left out of the project.
      if (
        !kinds[assotiationType] ||
        !getters[firstClassName] ||
        !getters[secondClassName]
      )
        return ''
      const [clash] = toLinkFields(link).filter(([entity, field]) => {
        const getter = toGetter(field)
        const isTwice = getters[entity].has(getter)
        getters[entity].add(getter)
        return isTwice
      })
      return clash
        ? `This gives ${clash[0]} a second field called “${clash[1]}”.`
        : ''
    }),
  }
  const count = [
    ...found.entities.flatMap(({ name, fields }) => [name, ...fields]),
    ...found.links,
  ].filter(Boolean).length
  return { ...found, count }
}
