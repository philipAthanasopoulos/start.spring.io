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
export const toEntities = ({
  cls,
  relation,
  third,
  rest,
  web,
  graphQl,
  hasDtos,
}) => {
  const make = (className, ...names) => ({
    className,
    fields: [
      { fieldName: 'id', classType: 'java.lang.Long', primaryKey: true },
      ...names.map(fieldName => ({ fieldName, classType: 'java.lang.String' })),
    ],
    generateRestController: rest,
    generateFrontendController: web,
    generateGraphQlController: graphQl,
    dtos: hasDtos ? [{ use: 'BOTH' }] : undefined,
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
export const toLinkCode = (first, relation, second, rest, isMongo) => {
  const [from, to] = kinds[relation]
  const word = count => (count === '*' ? 'Many' : 'One')
  // For the end with the key, and for the other one, which looks for its `field`
  const annotate = {
    jpa: (field, other, mine, theirs) => {
      const kind = `«@${word(mine)}To${word(theirs)}»`
      return [
        theirs === '1'
          ? `${kind}\n@JoinColumn(name = "«${toColumn(other.field)}»_id")`
          : kind,
        `${kind}(mappedBy = "«${field}»")`,
      ]
    },
    // In short lines, so they do not break halfway a word
    mongo: (field, other, mine, theirs) => [
      mine === '1' && theirs === '1'
        ? '@Indexed(unique = true,\n    sparse = true)\n«@DocumentReference»'
        : '«@DocumentReference»',
      `@ReadOnlyProperty
«@DocumentReference»(
    lookup = "{ '«${field}»' :
        ?#{#self._id} }",
    lazy = true)`,
    ],
  }
  const write = (own, other, mine, theirs, isOwner) => {
    const [owner, inverse] = annotate[isMongo ? 'mongo' : 'jpa'](
      mine === '*' ? own.fields : own.field,
      other,
      mine,
      theirs
    )
    // Without it, the two classes would be written inside each other as JSON.
    const ignore = rest ? '\n@JsonIgnore' : ''
    return `${isOwner ? owner : inverse + ignore}\nprivate ${
      theirs === '*'
        ? `List<«${other.cls}»> «${other.fields}»`
        : `«${other.cls}» «${other.field}»`
    };`
  }
  // The key is at the "many", or else in the first class.
  const isFirst = relation !== 'ONE_TO_MANY'
  return [
    write(first, second, from, to, isFirst),
    write(second, first, to, from, !isFirst),
  ]
}

// What the schema of the GraphQL API has for the first class.
export const toGraphQl = (
  { cls, field, fields },
  relation,
  second,
  hasVersion
) => {
  // The plural of "sheep" is no other name.
  const all = fields === field ? `all${cls}` : fields
  const link =
    kinds[relation][1] === '*'
      ? `«${second.fields}»: [«${second.cls}»!]`
      : `«${second.field}»: «${second.cls}»`
  return `type Query {
  «${all}»: [«${cls}»!]!
  «${field}»(id: ID!): «${cls}»
}

type «${cls}» {
  id: ID!
  name: String
  email: String${hasVersion ? '\n  version: Long' : ''}
  ${link}
}
# create, update, delete`
}

// As Hibernate writes them. Of the six databases, only Oracle has its own.
const sqlTypes = { bigint: 'bigint', varchar: 'varchar(255)' }
const oracleTypes = { bigint: 'number(19,0)', varchar: 'varchar2(255 char)' }

const draw = (
  { domainClassDescriptions, associationDescriptions },
  hasVersion,
  isDocument
) => {
  const names = domainClassDescriptions.map(({ className }) => className)
  return toTables(
    domainClassDescriptions.map(({ className, fields }) => ({
      name: className,
      fields: [
        ...fields.map(({ fieldName, classType }) => [
          fieldName,
          classType.split('.').pop(),
        ]),
        ...(hasVersion ? [['version', 'Long']] : []),
      ],
      isDocument,
    })),
    associationDescriptions.map(link => ({
      from: names.indexOf(link.firstClassName),
      to: names.indexOf(link.secondClassName),
      kind: kinds[link.assotiationType],
    }))
  ).tables
}

const mark = ({ name, key }) => (key === 'FK' ? `«${name}»` : name)

// The tables that the project makes for these classes when it first starts.
export const toSql = (example, database, hasVersion) => {
  const types = database === 'oracle' ? oracleTypes : sqlTypes
  const write = column =>
    `  ${mark(column)} ${types[column.type]}${
      column.key === 'PK' ? ' primary key' : ''
    }`

  return draw(example, hasVersion, false)
    .map(
      ({ name, columns }) =>
        `create table «${name}» (\n${columns.map(write).join(',\n')}\n);`
    )
    .join('\n')
}

// The same for MongoDB
export const toCollections = (example, hasVersion) =>
  draw(example, hasVersion, true)
    .map(
      ({ name, columns }) =>
        `«${name}»: {\n${columns
          .map(column => `  ${mark(column)}: ${column.type}`)
          .join(',\n')}\n}`
    )
    .join('\n')
