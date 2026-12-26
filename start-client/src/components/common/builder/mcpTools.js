import { LuFileText, LuList, LuPencil, LuPlus, LuTrash2 } from 'react-icons/lu'

import plural from '../UmlGraph/plural'
import { separate } from '../UmlGraph/tables'
import { findKey, isGenerated } from '../../utils/PrimaryKey'
import { hasController } from './controllers'

// The dependency that gives a project its MCP server.
export const mcpServer = 'spring-ai-mcp-server'

// 'OrderItem' reads as 'order item'.
const words = name => separate(name, ' ')

const people =
  /(author|customer|user|person|employee|student|teacher|member|reader|owner|patient|doctor)$/i

const texts = [
  [/^first_?name$/i, ['Ada', 'Alan', 'Grace', 'Jane']],
  [/^last_?name$/i, ['Lovelace', 'Turing', 'Hopper', 'Austen']],
  [/isbn/i, [1, 2, 3, 4].map(end => `978000000000${end}`)],
  [/mail/i, ['ada', 'alan', 'grace', 'jane'].map(who => `${who}@example.com`)],
]

const books = ['Emma', 'Dune', 'Ulysses', 'Persuasion']

const samples = {
  Boolean: ['true', 'false', 'true', 'true'],
  Character: ['A', 'B', 'C', 'D'],
  LocalDate: ['2026-03-14', '2026-05-02', '2026-08-21', '2026-11-30'],
  LocalTime: ['09:30', '12:00', '15:45', '18:10'],
  UUID: ['7c9e6679', '16fd2706', '550e8400', '9b2d5b1a'],
  URL: Array(4).fill('https://example.com'),
}
const moments = samples.LocalDate.map(
  (day, i) => `${day} ${samples.LocalTime[i]}`
)
const wholes = ['5', '3', '4', '2']
const decimals = ['12.50', '8.99', '24.00', '15.75']

const getSample = (className, { fieldName, classType }, row) => {
  const type = classType.split('.').pop()
  if (type === 'String') {
    const [, known] = texts.find(([name]) => name.test(fieldName)) || []
    if (known) return known[row]
    if (/^title$/i.test(fieldName) && /book$/i.test(className)) {
      return books[row]
    }
    if (/^name$/i.test(fieldName)) {
      return people.test(className)
        ? `${texts[0][1][row]} ${texts[1][1][row]}`
        : `${className} ${row + 1}`
    }
    return `${words(fieldName)} ${row + 1}`
  }
  if (samples[type]) return samples[type][row]
  if (/^(Double|Float|BigDecimal)$/.test(type)) return decimals[row]
  if (/^(Integer|Long|Short|Byte|BigInteger)$/.test(type)) return wholes[row]
  if (/(Time|Instant|Date)$/.test(type)) return moments[row]
  return '...'
}

export const getNamedFields = ({ fields }) =>
  (fields || []).filter(({ fieldName }) => fieldName)

// What an assistant can do with an entity. The keys are those of the API.
export const operations = [
  { key: 'GET_ALL', text: 'Get all', Icon: LuList },
  { key: 'GET_BY_ID', text: 'Get one', Icon: LuFileText },
  { key: 'CREATE', text: 'Create', Icon: LuPlus },
  { key: 'UPDATE', text: 'Update', Icon: LuPencil },
  { key: 'DELETE', text: 'Delete', Icon: LuTrash2 },
]

// The ones that are chosen for an entity, which are all of them at first.
export const getOperations = ({ mcpOperations }) =>
  operations
    .map(({ key }) => key)
    .filter(key => !mcpOperations || mcpOperations.includes(key))

// Whether the entities have different ones.
export const isToolsMixed = entities =>
  new Set(entities.map(entity => `${getOperations(entity)}`)).size > 1

// Those of an entity, in a few words
export const describeTools = entity => {
  const chosen = getOperations(entity)
  const list = isOn =>
    operations
      .filter(({ key }) => chosen.includes(key) === isOn)
      .map(({ text }) => text)
      .join(', ')
  if (chosen.length === operations.length) return 'All tools'
  if (chosen.length === operations.length - 1) return `All but ${list(false)}`
  if (`${chosen}` === 'GET_ALL,GET_BY_ID') return 'Read only'
  return list(true) || 'No tools'
}

// Like the API, which gives tools to an entity that has a controller.
export const hasTools = entity =>
  hasController(entity) && getOperations(entity).length > 0

// The tools have the names that the API writes in the project. What is asked
// and answered is an example.
export default function getTools(entity) {
  const { className } = entity
  const name = separate(className, '-')
  const item = words(className)
  const fields = getNamedFields(entity)
  const id = findKey(fields) || fields[0]
  const others = fields.filter(field => field !== id)

  const getRow = row => [
    [
      id.fieldName,
      /^(Integer|Long|Short|Byte|BigInteger)$/.test(
        id.classType.split('.').pop()
      )
        ? `${row + 1}`
        : getSample(className, id, row),
    ],
    ...others.map(field => [field.fieldName, getSample(className, field, row)]),
  ]
  const one = getRow(1)
  const [, idValue] = one[0]
  const [newId, ...added] = getRow(3)
  const text = others.findIndex(({ classType }) => /String$/.test(classType))
  // What the update changes
  const [changed, value] = added[Math.max(text, 0)] || []

  const chosen = getOperations(entity)
  return [
    {
      operation: 'GET_ALL',
      name: `get-${separate(plural(className), '-')}`,
      ask: `Show me all ${plural(item)}`,
      values: [],
      reply: `You have three ${plural(item)}.`,
      rows: [0, 1, 2].map(getRow),
    },
    {
      operation: 'GET_BY_ID',
      name: `get-${name}-by-id`,
      ask: `Find ${item} ${idValue}`,
      values: [one[0]],
      reply: `This is ${item} ${idValue}.`,
      rows: [one],
    },
    {
      operation: 'CREATE',
      name: `create-${name}`,
      ask:
        text < 0
          ? `Add a new ${item}`
          : `Add a new ${item} with ${words(added[text][0])} “${
              added[text][1]
            }”`,
      values: isGenerated(id) ? added : [newId, ...added],
      reply: `Done. The new ${item} is saved.`,
      rows: [[newId, ...added]],
    },
    {
      operation: 'UPDATE',
      name: `update-${name}`,
      ask: changed
        ? `Change the ${words(changed)} of ${item} ${idValue} to ${
            text < 0 ? value : `“${value}”`
          }`
        : `Change ${item} ${idValue}`,
      values: [one[0], ...(changed ? [[changed, value]] : [])],
      reply: changed
        ? `Done. This is ${item} ${idValue} now.`
        : `There is nothing to change in ${item} ${idValue}.`,
      rows: changed
        ? [one.map(pair => (pair[0] === changed ? [changed, value] : pair))]
        : [],
    },
    {
      operation: 'DELETE',
      name: `delete-${name}-by-id`,
      ask: `Delete ${item} ${idValue}`,
      values: [one[0]],
      reply: `Done. I deleted ${item} ${idValue}.`,
      rows: [],
    },
  ].filter(({ operation }) => chosen.includes(operation))
}
