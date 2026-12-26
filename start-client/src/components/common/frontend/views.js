import upperFirst from 'lodash/upperFirst'

import plural from '../UmlGraph/plural'
import { findKey, isGenerated } from '../../utils/PrimaryKey'
import { separate, toTable } from '../UmlGraph/tables'
import { getExample, getNamedFields, getPayload } from '../builder/mcpTools'
import { isInMongo } from '../builder/databases'

const inputs = {
  Boolean: 'checkbox',
  LocalDate: 'date',
  LocalDateTime: 'datetime-local',
  LocalTime: 'time',
}

const getInput = type =>
  /^(Integer|Long|Short|Byte|BigInteger|Double|Float|BigDecimal)$/.test(type)
    ? 'number'
    : inputs[type] || 'text'

// firstName reads as 'First name', and authorId as 'Author ID'.
export const toLabel = name =>
  upperFirst(separate(name, ' ')).replace(/(^| )id(s?)$/i, '$1ID$2')

// The name of a project, for people
export const toTitle = name =>
  upperFirst((name || 'demo').replace(/[-_]+/g, ' ').trim())

// What the pages of an entity show, with four records as an example. The words
// and addresses are the ones of the API.
export const describe = (entity, values = {}) => {
  const { className } = entity
  const item = separate(className, ' ')
  const key = findKey(entity.fields) || getNamedFields(entity)[0]
  const [sent, returned] = ['RECEIVED', 'RETURNED'].map(use =>
    getPayload(entity, use, values).map(field => {
      const type = field.classType.split('.').pop()
      return {
        name: field.fieldName,
        label: toLabel(field.fieldName),
        input: getInput(type),
        isKey: field.fieldName === key.fieldName,
        isUnbroken: /(Date|Time|Instant|UUID)$/.test(type),
        examples: [0, 1, 2, 3].map(row => getExample(entity, field, row)),
      }
    })
  )
  return {
    item,
    items: plural(item),
    path: `/${toTable(className)}`,
    ids: [0, 1, 2, 3].map(row => getExample(entity, key, row)),
    shown: returned,
    added: sent.filter(
      ({ isKey }) => !isKey || !isGenerated(key, isInMongo(entity, values))
    ),
    edited: sent.filter(
      ({ name, isKey }) =>
        !isKey && returned.some(({ name: other }) => other === name)
    ),
  }
}

// The pages in the order of the carousel, with their addresses
export const getViews = ({ item, items, path, ids }) => [
  { key: 'home', text: 'Home', path: '/' },
  { key: 'list', text: 'List', title: upperFirst(items), path },
  {
    key: 'details',
    text: 'Details',
    title: upperFirst(`${item} ${ids[1]}`),
    path: `${path}/${ids[1]}`,
  },
  { key: 'add', text: 'Add', title: `Add ${item}`, path: `${path}/add` },
  {
    key: 'edit',
    text: 'Edit',
    title: `Edit ${item} ${ids[1]}`,
    path: `${path}/edit/${ids[1]}`,
  },
]
