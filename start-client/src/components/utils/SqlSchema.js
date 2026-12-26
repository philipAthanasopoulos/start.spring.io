import camelCase from 'lodash/camelCase'
import lowerFirst from 'lodash/lowerFirst'
import uniqBy from 'lodash/uniqBy'
import upperFirst from 'lodash/upperFirst'

import singular from '../common/UmlGraph/singular'
import { getLinkFields, getLinkKey } from '../common/builder/links'
import { isReserved, keywords } from '../common/builder/problems'

// Turns the SQL that makes a database into entities and relationships. It reads
// the tables in dumps and scripts of all common databases, and skips the rest.

const text = "'[^']*(?:''[^']*)*(?:'|(?![^]))"
const escapedText = "'[^'\\\\]*(?:(?:\\\\[^]|'')[^'\\\\]*)*(?:'|(?![^]))"

// The smallest parts of SQL. What could look like a table but is none is one
// part as a whole: comments, the rows of a dump, and the code of functions.
const getParts = isMySql =>
  new RegExp(
    [
      '\\s+|--.*|^#.*|/\\*[^]*?(?:\\*/|(?![^]))',
      '^copy\\s[^;]*?\\sfrom\\s+stdin[^;]*;[^]*?(?:^\\\\\\.|(?![^]))',
      "^delimiter\\s+(?!;\\s|')[^]*?(?:^delimiter\\s+;(?!;)|(?![^]))",
      '(\\$\\w*\\$)[^]*?(?:\\1|(?![^]))',
      '(?<end>;|^(?:go|/)[ \\t]*$)',
      `e${escapedText}|(?<text>${isMySql ? escapedText : text})`,
      '(?<quoted>"[^"]*"|`[^`]*`|(?<![\\p{L}\\p{N}_])\\[(?!\\d*\\])[^\\]]{0,128}\\])',
      '(?<word>[\\p{L}\\p{N}_@#$]+)|(?<sign>[^])',
    ].join('|'),
    'gimu'
  )

const is = (item, ...words) => !!item?.isPlain && words.includes(item.key)
const isName = item => !!item?.name

// The statements that make or change something, as words, signs and groups. A
// group has what is between brackets.
const readStatements = sql => {
  const isMySql = /\bengine\s*=|\bauto_increment\b|^-- (mysql|mariadb)/im.test(
    sql
  )
  const statements = []
  // The groups that are not closed yet. The first is the statement itself.
  let open = []
  const addPart = ({ end, text: literal, quoted, word, sign }) => {
    if (end) open = []
    else if (!open.length && /^(create|alter)$/i.test(word)) {
      open = [[]]
      statements.push(open[0])
    }
    const group = open[open.length - 1]
    if (!group) return
    if (sign === '(') {
      open.push([])
      group.push({ items: open[open.length - 1] })
    } else if (sign === ')') {
      if (open.length > 1) open.pop()
    } else if (sign || word) {
      group.push({
        name: word,
        key: (sign || word).toLowerCase(),
        isPlain: true,
      })
    } else if (quoted || literal) {
      const name = (quoted || literal).slice(1, -1)
      group.push({ name, key: name.toLowerCase(), isText: !!literal })
    }
  }
  const parts = getParts(isMySql)
  let part = parts.exec(sql)
  while (part) {
    addPart(part.groups)
    part = parts.exec(sql)
  }
  return statements
}

const split = items =>
  items
    .reduce(
      (lists, item) => {
        if (is(item, ',')) lists.push([])
        else lists[lists.length - 1].push(item)
        return lists
      },
      [[]]
    )
    .filter(list => list.length > 0)

// A name like app."orders" that starts at an item, and where it ends
const readName = (items, start) => {
  const path = []
  let end = start
  while (isName(items[end])) {
    path.push(items[end].name)
    end += 1
    if (!is(items[end], '.')) break
    end += 1
  }
  return [path, end]
}

const readColumns = ({ items }) => split(items).map(([{ key }]) => key)

// What comes after the type of a column
const options = (
  'as auto_increment autoincrement check collate comment constraint default ' +
  'generated identity not null on primary references sparse unique'
).split(' ')

const readType = (items, start) => {
  const [path, next] = readName(items, start)
  const write = ({ items: inner, key }) =>
    inner ? `(${inner.map(write).join('')})` : key
  return [path[path.length - 1]?.toLowerCase(), ...items.slice(next).map(write)]
    .join(' ')
    .replace(/ (?=[([\]])/g, '')
}

const readColumn = (table, items) => {
  const [{ name, key }] = items
  const found = items.findIndex((item, i) => i > 0 && is(item, ...options))
  const end = found < 0 ? items.length : found
  table.columns.push({
    name,
    key,
    // SQL Server has no type for a column that is worked out from others.
    type: is(items[1], 'as') ? 'computed' : readType(items.slice(0, end), 1),
  })
  items.slice(end).forEach((item, i, rest) => {
    if (is(item, 'primary')) table.key.push(key)
    if (is(item, 'unique')) table.uniques.push([key])
    if (is(item, 'references')) {
      table.links.push({ columns: [key], path: readName(rest, i + 1)[0] })
    }
  })
}

// Some databases also have columns that are called "key" or "index".
const isIndex = ([first, second, third]) =>
  is(first, 'fulltext', 'spatial', 'key', 'index') &&
  (!!second?.items ||
    is(second, 'key', 'index') ||
    is(third, 'using', 'clustered', 'nonclustered', 'unique') ||
    (!!third?.items &&
      !third.items[0]?.isText &&
      !/^\d/.test(third.items[0]?.key)))

// A column, or a rule for the table
const readElement = (table, all) => {
  const isNamed =
    is(all[0], 'constraint') &&
    !is(all[1], 'primary', 'foreign', 'unique', 'check')
  const items = all.slice(isNamed ? readName(all, 1)[1] : 0)
  if (is(items[0], 'constraint')) items.shift()
  const [first, second] = items
  const group = items.find(item => item.items)
  if (is(first, 'primary') && is(second, 'key')) {
    if (group) table.key.push(...readColumns(group))
  } else if (is(first, 'unique')) {
    if (group) table.uniques.push(readColumns(group))
  } else if (is(first, 'foreign') && is(second, 'key')) {
    const at = items.findIndex(item => is(item, 'references'))
    if (group && at > 0) {
      table.links.push({
        columns: readColumns(group),
        path: readName(items, at + 1)[0],
      })
    }
  } else if (
    isName(first) &&
    !isNamed &&
    !is(first, 'check', 'default', 'exclude', 'like') &&
    !(is(first, 'period') && is(second, 'for')) &&
    !isIndex(items)
  ) {
    readColumn(table, items)
  }
}

const isSame = (path, other) =>
  path.join('.').toLowerCase() === other.join('.').toLowerCase()

// With or without its schema
const findTable = (tables, path) =>
  tables.find(table => isSame(table.path, path)) ||
  tables.find(table => isSame(table.path.slice(-1), path.slice(-1)))

// What can stand between CREATE and TABLE
const kindsOfTable = (
  'cached column external foreign global if local memory not or replace row ' +
  'temp temporary unlogged'
).split(' ')

const readTables = sql => {
  const tables = []
  // Types that the database has besides its own ones
  const types = new Map()
  // In SQL Server, a timestamp is no time but the version of a row.
  if (/^go\s*$|\[dbo\]|\bidentity\s*\(/im.test(sql)) {
    types.set('timestamp', 'rowversion')
  }

  const createTable = items => {
    const at = items.findIndex(item => is(item, 'table'))
    if (items.slice(1, at).some(item => is(item, 'temp', 'temporary'))) return
    const start = is(items[at + 1], 'if') ? at + 4 : at + 1
    // GRANT CREATE TABLE TO somebody
    if (is(items[start], 'to')) return
    const [path, end] = readName(items, start)
    if (!path.length || /^[#@]/.test(path[0]) || is(items[end], 'partition')) {
      return
    }
    const table = { path, columns: [], key: [], uniques: [], links: [] }
    if (items[end]?.items) {
      split(items[end].items).forEach(element => readElement(table, element))
    }
    const old = tables.findIndex(other => isSame(other.path, path))
    if (old < 0) tables.push(table)
    else tables[old] = table
  }

  const alterTable = items => {
    let start = 2
    while (is(items[start], 'only', 'if', 'exists')) start += 1
    const [path, end] = readName(items, start)
    const table = findTable(tables, path)
    if (!table) return
    let isAdding = false
    split(items.slice(end)).forEach(action => {
      const at = action.findIndex(item => is(item, 'add'))
      // SQL Server writes WITH CHECK ADD.
      if (at === 0 || is(action[0], 'with')) {
        isAdding = true
        const [first, ...rest] = action.slice(at + 1)
        const element = is(first, 'column') ? rest : [first, ...rest]
        if (is(element[0], 'if')) element.splice(0, 3)
        // Oracle puts them in brackets.
        if (element[0]?.items) {
          split(element[0].items).forEach(item => readElement(table, item))
        } else {
          readElement(table, element)
        }
      } else if (is(action[0], 'attach')) {
        const partition = findTable(tables, readName(action, 2)[0])
        // The foreign keys of a partition count for the whole table.
        if (partition) {
          Object.assign(partition, { isPart: true, links: table.links })
        }
      } else if (isAdding && is(action[0], 'constraint')) {
        readElement(table, action)
      } else {
        isAdding = false
      }
    })
  }

  const createIndex = items => {
    const at = items.findIndex(item => is(item, 'on'))
    const table = findTable(
      tables,
      readName(items, is(items[at + 1], 'only') ? at + 2 : at + 1)[0]
    )
    const group = items.slice(at).find(item => item.items)
    // One with a condition is not for every row.
    if (table && group && !items.some(item => is(item, 'where'))) {
      table.uniques.push(readColumns(group))
    }
  }

  const createType = items => {
    const [path, end] = readName(items, 2)
    const start = is(items[end], 'as', 'from') ? end + 1 : end
    if (!is(items[start], 'table') && isName(items[start])) {
      types.set(
        path[path.length - 1].toLowerCase(),
        readType(items.slice(0, start + 4), start)
      )
    }
  }

  const readStatement = items => {
    const [first, second, third] = items
    const at = items.findIndex(item => is(item, 'table'))
    if (is(first, 'alter')) {
      if (is(second, 'table')) alterTable(items)
    } else if (is(second, 'type', 'domain')) {
      createType(items)
    } else if (is(second, 'unique') && (is(third, 'index') || at < 0)) {
      createIndex(items)
    } else if (
      at > 0 &&
      items.slice(1, at).every(item => is(item, ...kindsOfTable))
    ) {
      createTable(items)
    }
  }

  readStatements(sql).forEach(items => {
    // SQL Server does not need anything between two statements.
    const starts = items.flatMap((item, i) =>
      i > 0 &&
      (is(item, 'create') || (is(item, 'alter') && is(items[i + 1], 'table')))
        ? [i]
        : []
    )
    ;[0, ...starts].forEach((start, i) =>
      readStatement(items.slice(start, starts[i]))
    )
  })
  return { tables: tables.filter(({ isPart }) => !isPart), types }
}

// The Java types of columns, by the start of their SQL type
const javaTypes = [
  [/^(bool|bit$|(bit|number|tinyint)\(1(,0)?\))/, 'java.lang.Boolean'],
  [/^(uuid|uniqueidentifier|(binary|raw)\(16\))/, 'java.util.UUID'],
  [
    /^(bigint|bigserial|int8|serial8|int(eger)?(\(\d+\))? unsigned)/,
    'java.lang.Long',
  ],
  [
    /^((int|integer|int4|serial|serial4|mediumint|year)\b|smallint(\(\d+\))? unsigned)/,
    'java.lang.Integer',
  ],
  [/^(smallint|int2|smallserial|serial2|tinyint)\b/, 'java.lang.Short'],
  [/^(small)?money/, 'java.math.BigDecimal'],
  [/^(real|float|double|binary_(float|double))/, 'java.lang.Double'],
  [/^(timestamptz|datetimeoffset|timestamp.* with )/, 'java.time.Instant'],
  [/^(timestamp|(small)?datetime)/, 'java.time.LocalDateTime'],
  [/^date/, 'java.time.LocalDate'],
  [/^time/, 'java.time.LocalTime'],
  [/^(binary|long raw)/, ''],
  [
    /char|text|clob|^(enum|cidr|inet|interval|json|long|macaddr|name|set|string|sysname|xml)/,
    'java.lang.String',
  ],
]

const toWhole = digits => {
  // Hibernate writes a Long as number(19,0) on Oracle.
  if (digits > 19) return 'java.math.BigInteger'
  if (digits > 9) return 'java.lang.Long'
  return digits > 4 ? 'java.lang.Integer' : 'java.lang.Short'
}

const toJavaType = (type, types, isKey) => {
  if (!type) return 'java.lang.String'
  if (/\[|\barray\b/.test(type)) return ''
  const own = types.get(type.split(/[( ]/)[0])
  if (own) return toJavaType(own, types, isKey)
  const number = type.match(
    /^(?:dec|decimal|fixed|number|numeric)\b(?:\((\d+)(?:,(-?\d+))?)?/
  )
  if (number && type !== 'number(1)' && type !== 'number(1,0)') {
    const [, digits, decimals = '0'] = number
    if (digits && decimals === '0') return toWhole(+digits)
    // Oracle has no other type for whole numbers.
    return isKey && !digits ? 'java.lang.Long' : 'java.math.BigDecimal'
  }
  return (javaTypes.find(([start]) => start.test(type)) || [])[1] || ''
}

// Where tools for databases keep their own notes
const ofTools =
  /^(flyway_schema_history|databasechangelog(lock)?|schema_migrations|ar_internal_metadata|__efmigrationshistory|alembic_version|(django|knex|_prisma)?_?migrations(_lock)?|doctrine_migration_versions|sqlite_\w+|sysdiagrams|hibernate_sequences?)$/i

const isOfTool = ({ path, columns }) =>
  ofTools.test(path[path.length - 1]) ||
  (columns.length === 1 && columns[0].key === 'next_val')

// With a number if something else has the name, in capitals or not
const makeUnique = (name, taken) => {
  let unique = name
  for (let i = 2; taken.has(unique.toLowerCase()); i += 1) unique = name + i
  taken.add(unique.toLowerCase())
  return unique
}

const toClassName = path => {
  const name = upperFirst(
    singular(camelCase(path[path.length - 1].replace(/^tbl_?(?=.)/i, '')))
  )
  if (!name || /^\d/.test(name)) return `Table${name || 'X'}`
  return isReserved(name) ? `${name}Entity` : name
}

const toFieldName = (column, className) => {
  const name = camelCase(column)
  return !name || /^\d/.test(name) || keywords.has(name)
    ? lowerFirst(className) + upperFirst(name)
    : name
}

// Without foreign keys, a column like author_id still says what it is for.
const linkByName = tables => {
  const byName = new Map(
    tables.map(table => [toClassName(table.path).toLowerCase(), table])
  )
  tables.forEach(table =>
    table.columns.forEach(({ name, key }) => {
      const [, start = ''] = name.match(/^(.+?)_?id$/i) || []
      const target = byName.get(camelCase(start).toLowerCase())
      if (target && target !== table) {
        table.links.push({ columns: [key], target })
      }
    })
  )
}

const has = (columns, others) => others.every(name => columns.includes(name))

// A table that only says which rows of two others belong together
const isJoin = ({ key, columns, links, uniques }) => {
  if (links.length !== 2) return false
  const pair = links.flatMap(link => link.columns)
  // It can have an id, if every pair is only there once.
  const hasId = uniques.some(unique => has(unique, pair))
  return columns.every(
    column => pair.includes(column.key) || (hasId && `${key}` === column.key)
  )
}

const build = (tables, types, joins) => {
  const leftOut = []
  const classNames = new Set()
  const entities = new Map()

  const addField = ({ className, fields, names }, table, column, isKey) => {
    const classType = toJavaType(column.type, types, isKey)
    if (!classType) {
      const [type] = column.type.split('(')
      leftOut.push(
        `${table.path[table.path.length - 1]}.${column.name} (${type})`
      )
      return []
    }
    const fieldName = makeUnique(toFieldName(column.name, className), names)
    fields.push({
      fieldName,
      classType,
      ...(isKey && { primaryKey: true }),
      ...(!isKey &&
        table.uniques.some(unique => `${unique}` === column.key) && {
          unique: true,
        }),
      place: table.columns.indexOf(column),
    })
    return [`${className}.${fieldName}`]
  }

  const newKeys = []
  tables
    .filter(table => !joins.includes(table))
    .forEach(table => {
      const { path, key, columns, links } = table
      const name = toClassName(path)
      const isTaken = classNames.has(name.toLowerCase()) && path.length > 1
      const className = makeUnique(
        isTaken ? upperFirst(camelCase(path[path.length - 2])) + name : name,
        classNames
      )
      const entity = { className, fields: [], names: new Set() }
      entities.set(table, entity)

      const others = columns.filter(
        column => !links.some(link => link.columns.includes(column.key))
      )
      const own =
        others.find(column => column.key === `${key}`) ||
        // An id is enough where the key has more columns.
        others.find(column =>
          ['id', `${lowerFirst(className)}Id`].includes(camelCase(column.name))
        )
      if (!own || !toJavaType(own.type, types, true)) {
        newKeys.push(className)
        entity.names.add('id')
        entity.fields.push({
          fieldName: 'id',
          classType: 'java.lang.Long',
          primaryKey: true,
          place: -1,
        })
      }
      others.forEach(column => addField(entity, table, column, column === own))
    })

  const byClassName = new Map(
    [...entities.values()].map(entity => [entity.className, entity])
  )
  const associationDescriptions = []
  // Two entities can be linked more than once, as long as every link has fields
  // with other names.
  const addLink = (first, assotiationType, second) => {
    const link = {
      firstClassName: entities.get(first).className,
      assotiationType,
      secondClassName: entities.get(second).className,
    }
    const { owner, name } = getLinkKey(link)
    const added = uniqBy([...getLinkFields(link), [owner, name]], names =>
      `${names}`.toLowerCase()
    )
    const isTaken = ([className, field]) =>
      byClassName.get(className).names.has(field.toLowerCase())
    if (added.length < 3 || added.some(isTaken)) return false
    added.forEach(([className, field]) =>
      byClassName.get(className).names.add(field.toLowerCase())
    )
    associationDescriptions.push(link)
    return true
  }

  // The links that are called after their entity get its name first.
  const isAfter = ({ columns, target }) =>
    [`${columns}`, `${columns}`.replace(/_?id$/, '')].some(
      name =>
        camelCase(name).toLowerCase() ===
        entities.get(target).className.toLowerCase()
    )
  const links = [...entities.keys()].flatMap(table =>
    table.links.map(link => ({ ...link, table }))
  )
  const added = [
    ...links.filter(isAfter),
    ...links.filter(link => !isAfter(link)),
  ].filter(({ table, columns, target }) =>
    [table.key, ...table.uniques].some(
      unique => unique.length > 0 && has(columns, unique)
    )
      ? addLink(table, 'ONE_TO_ONE', target)
      : addLink(target, 'ONE_TO_MANY', table)
  )
  const failed = joins.filter(
    ({ links: [first, second] }) =>
      !addLink(first.target, 'MANY_TO_MANY', second.target)
  )
  // Then it becomes an entity, between the other two.
  if (failed.length > 0) {
    return build(
      tables,
      types,
      joins.filter(table => !failed.includes(table))
    )
  }

  const plainLinks = [...entities].flatMap(([table, entity]) =>
    table.columns
      .filter(
        ({ key }) =>
          table.links.some(({ columns }) => columns.includes(key)) &&
          !added.some(
            link => link.table === table && link.columns.includes(key)
          )
      )
      .flatMap(column => addField(entity, table, column, false))
  )
  return {
    domainClassDescriptions: [...entities.values()].map(
      ({ className, fields }) => ({
        className,
        fields: [...fields]
          .sort((a, b) => a.place - b.place)
          .map(({ place, ...field }) => field),
      })
    ),
    associationDescriptions,
    leftOut,
    newKeys,
    plainLinks,
  }
}

// The entities and relationships, as the form keeps them. It also says what did
// not fit in them.
export default function parseSchema(sql) {
  const { tables: all, types } = readTables(sql)
  const isUsed = table => table.columns.length > 0 && !isOfTool(table)
  const found = all.filter(isUsed)
  const tables = found.map(table => ({ ...table }))
  tables.forEach((table, i) => {
    tables[i].links = uniqBy(
      table.links
        .map(({ columns, path }) => ({
          columns,
          target: findTable(tables, path),
        }))
        .filter(({ target }) => target),
      ({ columns }) => `${columns}`
    )
  })
  const isByName = tables.every(({ links }) => links.length === 0)
  if (isByName) linkByName(tables)
  const targets = new Set(
    tables.flatMap(({ links }) => links.map(({ target }) => target))
  )
  return {
    ...build(
      tables,
      types,
      tables.filter(table => isJoin(table) && !targets.has(table))
    ),
    leftOutTables: all
      .filter(table => !isUsed(table))
      .map(({ path }) => path[path.length - 1]),
    isByName: isByName && targets.size > 0,
  }
}

// SQL Server saves scripts as UTF-16, and some old files are not in Unicode.
export const readText = buffer => {
  const [first, second] = new Uint8Array(
    buffer,
    0,
    Math.min(2, buffer.byteLength)
  )
  if (first === 0xff && second === 0xfe) {
    return new TextDecoder('utf-16le').decode(buffer)
  }
  if (first === 0xfe && second === 0xff) {
    return new TextDecoder('utf-16be').decode(buffer)
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch (error) {
    return new TextDecoder('windows-1252').decode(buffer)
  }
}
