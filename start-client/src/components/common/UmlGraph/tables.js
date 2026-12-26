import lowerFirst from 'lodash/lowerFirst'

import plural from './plural'

// What the fields become in the database, by the name of their Java type.
export const columnTypes = {
  String: 'varchar',
  Character: 'char',
  Integer: 'integer',
  Long: 'bigint',
  Double: 'double',
  BigDecimal: 'numeric',
  Float: 'real',
  Short: 'smallint',
  Byte: 'smallint',
  BigInteger: 'numeric',
  Boolean: 'boolean',
  LocalDate: 'date',
  LocalTime: 'time',
  LocalDateTime: 'timestamp',
  ZonedDateTime: 'timestamptz',
  Instant: 'timestamptz',
  Date: 'timestamp',
  UUID: 'uuid',
  URL: 'varchar',
  URI: 'binary',
  File: 'binary',
}

// The same for MongoDB
const documentTypes = {
  String: 'string',
  Character: 'string',
  Integer: 'int',
  Long: 'long',
  Double: 'double',
  BigDecimal: 'decimal',
  Float: 'double',
  Short: 'int',
  Byte: 'int',
  BigInteger: 'decimal',
  Boolean: 'bool',
  LocalDate: 'date',
  LocalTime: 'date',
  LocalDateTime: 'date',
  ZonedDateTime: 'date',
  Instant: 'date',
  Date: 'date',
  UUID: 'binData',
  URL: 'string',
  URI: 'string',
  File: 'string',
}

// Splits a name like OrderItem in the words that the API sees in it.
export const separate = (name, separator) =>
  name.replace(/([a-z\d])([A-Z])(?=[a-z\d])/g, `$1${separator}$2`).toLowerCase()

// firstName becomes first_name, as Spring Boot does it.
export const toColumn = name => separate(name, '_')

// The class OrderItem becomes order_item_id, and many of them order_items_id.
const toKey = name => `${toColumn(lowerFirst(name))}_id`
const toManyKey = name => `${toColumn(plural(lowerFirst(name)))}_id`

export const toTable = name => plural(name.toLowerCase())

const typeOf = ({ isDocument }, type) =>
  (isDocument ? documentTypes : columnTypes)[type] || ''

const typeOfKey = item => {
  const { fields, key = 'id', isDocument } = item
  const [, type] = fields.find(([name]) => name === key) || [key, 'Long']
  // MongoDB makes these up itself.
  return isDocument && key === 'id' && type === 'String'
    ? 'objectId'
    : typeOf(item, type)
}

// Turns the classes into the tables of the generated project. A link becomes a
// foreign key, or a table of its own when there are many at both ends. Links
// tell how many rows there can be at each end: 'one', 'maybe' (none or one) or
// 'many' (any number). In MongoDB they are collections, in which the fields keep
// their names, and one record has the keys of many others in a list.
export default function toTables(classes, links) {
  const tables = classes.map(item => {
    const { name, fields, key = 'id', isDocument } = item
    return {
      name: name ? toTable(name) : 'Unnamed',
      columns: fields.map(([field, type, isUnique]) =>
        field === key
          ? {
              name: isDocument ? '_id' : toColumn(field),
              type: typeOfKey(item),
              key: 'PK',
            }
          : {
              name: isDocument ? field : toColumn(field),
              type: typeOf(item, type),
              key: isUnique ? 'UK' : '',
            }
      ),
    }
  })

  const addKey = (table, name, target, list = '') => {
    const known = tables[table].columns.find(column => column.name === name)
    if (known) known.key = known.key || 'FK'
    else
      tables[table].columns.push({
        name,
        type: typeOfKey(classes[target]) + list,
        key: 'FK',
      })
  }

  const tableLinks = links.flatMap(({ from, to, kind }) => {
    const [first, second] = [classes[from].name, classes[to].name]
    if (classes[from].isDocument) {
      const ends = kind.slice(0, 2).map(end => (end === '*' ? 'many' : 'maybe'))
      if (kind[1] === '1') addKey(from, lowerFirst(second), to)
      else if (kind[0] === '1') addKey(to, lowerFirst(first), from)
      else addKey(from, plural(lowerFirst(second)), to, '[]')
      return [{ from, to, ends }]
    }
    if (kind[0] === '*' && kind[1] === '*') {
      const between = tables.length
      tables.push({
        name: `${tables[from].name}_${tables[to].name}`,
        columns: [],
      })
      addKey(between, toManyKey(first), from)
      addKey(between, toManyKey(second), to)
      return [
        { from, to: between, ends: ['one', 'many'] },
        { from: between, to, ends: ['many', 'one'] },
      ]
    }
    if (kind[1] === '*') {
      addKey(to, toKey(first), from)
      return [{ from, to, ends: ['maybe', 'many'] }]
    }
    addKey(from, toKey(second), to)
    return [{ from, to, ends: [kind[0] === '*' ? 'many' : 'maybe', 'maybe'] }]
  })

  return { tables, links: tableLinks }
}
