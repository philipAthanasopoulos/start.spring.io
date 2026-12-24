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

// firstName becomes first_name, as Spring Boot does it.
export const toColumn = name =>
  name.replace(/([a-z\d])([A-Z])(?=[a-z\d])/g, '$1_$2').toLowerCase()

// The class OrderItem becomes order_item_id, and many of them order_items_id.
const toKey = name => `${toColumn(lowerFirst(name))}_id`
const toManyKey = name => `${toColumn(plural(lowerFirst(name)))}_id`

const toTable = name => plural(name.toLowerCase())

const typeOfId = ({ fields }) => {
  const id = fields.find(([name]) => name === 'id')
  return id ? columnTypes[id[1]] || '' : 'bigint'
}

// Turns the classes into the tables of the generated project. A link becomes a
// foreign key, or a table of its own when there are many at both ends. Links
// tell how many rows there can be at each end: 'one', 'maybe' (none or one) or
// 'many' (any number).
export default function toTables(classes, links) {
  const tables = classes.map(({ name, fields }) => ({
    name: name ? toTable(name) : 'Unnamed',
    columns: fields.map(([field, type]) => ({
      name: toColumn(field),
      type: columnTypes[type] || '',
      key: field === 'id' ? 'PK' : '',
    })),
  }))

  const addKey = (table, name, target) => {
    const known = tables[table].columns.find(column => column.name === name)
    if (known) known.key = known.key || 'FK'
    else
      tables[table].columns.push({
        name,
        type: typeOfId(classes[target]),
        key: 'FK',
      })
  }

  const tableLinks = links.flatMap(({ from, to, kind }) => {
    const [first, second] = [classes[from].name, classes[to].name]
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
