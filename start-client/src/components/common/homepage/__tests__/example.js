import {
  toCollections,
  toEntities,
  toGraphQl,
  toLinkCode,
  toNames,
  toSql,
} from '../example'

const options = {
  relation: 'ONE_TO_MANY',
  third: true,
  rest: true,
  web: false,
  graphQl: true,
}
const read = cls => {
  const result = toEntities({ ...options, cls })
  return [
    result.domainClassDescriptions.map(({ className }) => className),
    result.associationDescriptions.map(link => Object.values(link).join(' ')),
  ]
}

describe('toNames', () => {
  it('should name things like the generated project', () => {
    expect(toNames('category')).toEqual({
      cls: 'Category',
      item: 'category',
      path: 'categories',
      all: 'Categories',
      field: 'category',
      fields: 'categories',
    })
    expect(toNames('OrderItem')).toEqual({
      cls: 'OrderItem',
      item: 'orderitem',
      path: 'orderitems',
      all: 'OrderItems',
      field: 'orderItem',
      fields: 'orderItems',
    })
    expect(toNames('Child').all).toBe('Children')
  })
})

describe('toEntities', () => {
  it('should hand the classes and links to the builder', () => {
    expect(read('Author')).toEqual([
      ['Author', 'Book', 'Publisher'],
      ['Author ONE_TO_MANY Book', 'Book MANY_TO_ONE Publisher'],
    ])
    const [author] = toEntities({
      ...options,
      cls: 'Author',
    }).domainClassDescriptions
    expect(author).toEqual({
      className: 'Author',
      fields: [
        { fieldName: 'id', classType: 'java.lang.Long', primaryKey: true },
        { fieldName: 'name', classType: 'java.lang.String' },
        { fieldName: 'email', classType: 'java.lang.String' },
      ],
      generateRestController: true,
      generateFrontendController: false,
      generateGraphQlController: true,
    })
  })

  it('should give every class a DTO when they are chosen', () => {
    const { domainClassDescriptions } = toEntities({
      ...options,
      cls: 'Author',
      hasDtos: true,
    })
    expect(domainClassDescriptions.map(({ dtos }) => dtos)).toEqual([
      [{ use: 'BOTH' }],
      [{ use: 'BOTH' }],
      [{ use: 'BOTH' }],
    ])
  })

  it('should not make the same class twice', () => {
    expect(read('Book')).toEqual([
      ['Book', 'Publisher'],
      ['Book MANY_TO_ONE Publisher'],
    ])
    expect(read('Publisher')).toEqual([
      ['Publisher', 'Book'],
      ['Publisher ONE_TO_MANY Book'],
    ])
  })
})

// Checked against the tables that generated projects make.
describe('toSql', () => {
  const write = (relation, database, hasVersion) =>
    toSql(
      toEntities({ ...options, relation, cls: 'Author', third: false }),
      database,
      hasVersion
    ).replace(/[«»]/g, '')

  it('should write the tables of the generated project', () => {
    expect(write('ONE_TO_MANY', 'postgresql')).toBe(`create table authors (
  id bigint primary key,
  name varchar(255),
  email varchar(255)
);
create table books (
  id bigint primary key,
  title varchar(255),
  author_id bigint
);`)
    expect(write('MANY_TO_MANY', 'mysql'))
      .toContain(`create table authors_books (
  authors_id bigint,
  books_id bigint
);`)
  })

  it('should have a column for the version', () => {
    expect(write('ONE_TO_MANY', 'postgresql', true))
      .toContain(`create table books (
  id bigint primary key,
  title varchar(255),
  version bigint,
  author_id bigint
);`)
  })

  it('should use the types of the database', () => {
    expect(write('MANY_TO_ONE', 'oracle')).toContain(`create table authors (
  id number(19,0) primary key,
  name varchar2(255 char),
  email varchar2(255 char),
  book_id number(19,0)
);`)
  })
})

// Checked against the documents that generated projects save. Spring Data adds a
// `_class` to them.
describe('toCollections', () => {
  const write = relation =>
    toCollections(
      toEntities({ ...options, relation, cls: 'Author', third: false }),
      true
    ).replace(/[«»]/g, '')

  it('should write the collections of the generated project', () => {
    expect(write('ONE_TO_MANY')).toBe(`authors: {
  _id: long,
  name: string,
  email: string,
  version: long
}
books: {
  _id: long,
  title: string,
  version: long,
  author: long
}`)
    expect(write('MANY_TO_MANY')).toContain('  version: long,\n  books: long[]')
  })
})

// Copied from generated projects.
describe('toGraphQl', () => {
  const write = (typed, relation, hasVersion) =>
    toGraphQl(toNames(typed), relation, toNames('Book'), hasVersion).replace(
      /[«»]/g,
      ''
    )

  it('should write the schema of the generated project', () => {
    expect(write('Author', 'ONE_TO_MANY')).toBe(`type Query {
  authors: [Author!]!
  author(id: ID!): Author
}

type Author {
  id: ID!
  name: String
  email: String
  books: [Book!]
}
# create, update, delete`)
    expect(write('Author', 'MANY_TO_ONE', true)).toContain(
      '  email: String\n  version: Long\n  book: Book\n'
    )
  })

  it('should keep one record apart from all of them', () => {
    expect(write('Sheep', 'ONE_TO_MANY')).toContain(
      '  allSheep: [Sheep!]!\n  sheep(id: ID!): Sheep\n'
    )
  })
})

// Copied from generated projects.
describe('toLinkCode', () => {
  it.each([
    [
      'ONE_TO_ONE',
      '@OneToOne\n@JoinColumn(name = "book_id")\nprivate Book book;',
      '@OneToOne(mappedBy = "book")\n@JsonIgnore\nprivate Author author;',
    ],
    [
      'ONE_TO_MANY',
      '@OneToMany(mappedBy = "author")\n@JsonIgnore\nprivate List<Book> books;',
      '@ManyToOne\n@JoinColumn(name = "author_id")\nprivate Author author;',
    ],
    [
      'MANY_TO_ONE',
      '@ManyToOne\n@JoinColumn(name = "book_id")\nprivate Book book;',
      '@OneToMany(mappedBy = "book")\n@JsonIgnore\nprivate List<Author> authors;',
    ],
    [
      'MANY_TO_MANY',
      '@ManyToMany\nprivate List<Book> books;',
      '@ManyToMany(mappedBy = "books")\n@JsonIgnore\nprivate List<Author> authors;',
    ],
  ])('should write %s like the generated project', (relation, ...code) => {
    expect(
      toLinkCode(toNames('Author'), relation, toNames('Book'), true).map(end =>
        end.replace(/[«»]/g, '')
      )
    ).toEqual(code)
  })

  it('should keep the capitals of a class, and only hide JSON if there is any', () => {
    expect(
      toLinkCode(
        toNames('OrderItem'),
        'ONE_TO_MANY',
        toNames('GiftCard'),
        false
      ).map(end => end.replace(/[«»]/g, ''))
    ).toEqual([
      '@OneToMany(mappedBy = "orderItem")\nprivate List<GiftCard> giftCards;',
      '@ManyToOne\n@JoinColumn(name = "order_item_id")\nprivate OrderItem orderItem;',
    ])
  })

  it.each([
    [
      'ONE_TO_ONE',
      '@Indexed(unique = true, sparse = true)\n@DocumentReference\nprivate Book book;',
      `@ReadOnlyProperty\n@DocumentReference(lookup = "{ 'book' : ?#{#self._id} }", lazy = true)\n@JsonIgnore\nprivate Author author;`,
    ],
    [
      'ONE_TO_MANY',
      `@ReadOnlyProperty\n@DocumentReference(lookup = "{ 'author' : ?#{#self._id} }", lazy = true)\n@JsonIgnore\nprivate List<Book> books;`,
      '@DocumentReference\nprivate Author author;',
    ],
    [
      'MANY_TO_ONE',
      '@DocumentReference\nprivate Book book;',
      `@ReadOnlyProperty\n@DocumentReference(lookup = "{ 'book' : ?#{#self._id} }", lazy = true)\n@JsonIgnore\nprivate List<Author> authors;`,
    ],
    [
      'MANY_TO_MANY',
      '@DocumentReference\nprivate List<Book> books;',
      `@ReadOnlyProperty\n@DocumentReference(lookup = "{ 'books' : ?#{#self._id} }", lazy = true)\n@JsonIgnore\nprivate List<Author> authors;`,
    ],
  ])(
    'should write %s for MongoDB too, in shorter lines',
    (relation, ...code) => {
      expect(
        toLinkCode(
          toNames('Author'),
          relation,
          toNames('Book'),
          true,
          true
        ).map(end =>
          end
            .replace(/[«»]/g, '')
            .replace(/\(\n +/g, '(')
            .replace(/\n +/g, ' ')
        )
      ).toEqual(code)
    }
  )
})
