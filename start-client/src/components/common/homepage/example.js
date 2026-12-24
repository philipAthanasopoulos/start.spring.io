import lowerFirst from 'lodash/lowerFirst'

import kinds from '../UmlGraph/kinds'
import plural from '../UmlGraph/plural'
import toTables, { toColumn } from '../UmlGraph/tables'

// The names that the generator makes from the one that was typed.
export const toNames = typed => {
  const cls = typed[0].toUpperCase() + typed.slice(1)
  const item = typed.toLowerCase()
  const field = lowerFirst(typed)
  const fields = plural(field)
  return {
    cls,
    item,
    path: plural(item),
    all: `${cls[0]}${fields.slice(1)}`,
    field,
    fields,
  }
}

// The classes on the landing page, as the builder keeps them. A class that was
// renamed to one of the others takes its place.
export const toEntities = ({ cls, relation, third, rest, web }) => {
  const make = (className, ...names) => ({
    className,
    fields: [
      { fieldName: 'id', classType: 'java.lang.Long', primaryKey: true },
      ...names.map(fieldName => ({ fieldName, classType: 'java.lang.String' })),
    ],
    generateRestController: rest,
    generateFrontendController: web,
  })
  const link = (firstClassName, assotiationType, secondClassName) => ({
    firstClassName,
    assotiationType,
    secondClassName,
  })
  const hasBook = cls.toLowerCase() !== 'book'
  const hasPublisher = third && cls.toLowerCase() !== 'publisher'

  return {
    domainClassDescriptions: [
      make(cls, 'name', 'email'),
      hasBook && make('Book', 'title'),
      hasPublisher && make('Publisher', 'city'),
    ].filter(Boolean),
    associationDescriptions: [
      hasBook && link(cls, relation, 'Book'),
      hasPublisher && link(hasBook ? 'Book' : cls, 'MANY_TO_ONE', 'Publisher'),
    ].filter(Boolean),
  }
}

// What a link adds to the class at each of its ends, as the generator writes it.
export const toLinkCode = (first, relation, second, rest) => {
  const [from, to] = kinds[relation]
  const word = count => (count === '*' ? 'Many' : 'One')
  const write = (own, other, mine, theirs, isOwner) => {
    const column =
      theirs === '1'
        ? `\n@JoinColumn(name = "«${toColumn(other.field)}»_id")`
        : ''
    const field = mine === '*' ? own.fields : own.field
    // Without it, the two classes would be written inside each other as JSON.
    const ignore = rest ? '\n@JsonIgnore' : ''
    return `«@${word(mine)}To${word(theirs)}»${
      isOwner ? column : `(mappedBy = "«${field}»")${ignore}`
    }\nprivate ${
      theirs === '*'
        ? `List<«${other.cls}»> «${other.fields}»`
        : `«${other.cls}» «${other.field}»`
    };`
  }
  // The foreign key is at the "many", or else in the first class.
  const isFirst = relation !== 'ONE_TO_MANY'
  return [
    write(first, second, from, to, isFirst),
    write(second, first, to, from, !isFirst),
  ]
}

// As Hibernate writes them. Of the six databases, only Oracle has its own.
const sqlTypes = { bigint: 'bigint', varchar: 'varchar(255)' }
const oracleTypes = { bigint: 'number(19,0)', varchar: 'varchar2(255 char)' }

// The tables that the project makes for these classes when it first starts.
export const toSql = (
  { domainClassDescriptions, associationDescriptions },
  database
) => {
  const types = database === 'oracle' ? oracleTypes : sqlTypes
  const names = domainClassDescriptions.map(({ className }) => className)
  const { tables } = toTables(
    domainClassDescriptions.map(({ className, fields }) => ({
      name: className,
      fields: fields.map(({ fieldName, classType }) => [
        fieldName,
        classType.split('.').pop(),
      ]),
    })),
    associationDescriptions.map(link => ({
      from: names.indexOf(link.firstClassName),
      to: names.indexOf(link.secondClassName),
      kind: kinds[link.assotiationType],
    }))
  )
  const write = ({ name, type, key }) =>
    `  ${key === 'FK' ? `«${name}»` : name} ${types[type]}${
      key === 'PK' ? ' primary key' : ''
    }`

  return tables
    .map(
      ({ name, columns }) =>
        `create table «${name}» (\n${columns.map(write).join(',\n')}\n);`
    )
    .join('\n')
}
