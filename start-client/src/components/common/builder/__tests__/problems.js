import findProblems from '../problems'

const field = fieldName => ({ fieldName, classType: 'java.lang.String' })
const entity = (className, ...names) => ({
  className,
  fields: ['id', ...names].map(field),
})
const link = (firstClassName, assotiationType, secondClassName) => ({
  firstClassName,
  assotiationType,
  secondClassName,
})
const count = (domainClassDescriptions, associationDescriptions) =>
  findProblems({ domainClassDescriptions, associationDescriptions }).count

describe('findProblems', () => {
  it('should accept what the generator can handle', () => {
    expect(findProblems({}).count).toBe(0)
    expect(count([entity('Order', 'note'), entity('user', 'Name')])).toBe(0)
    // Not started yet, so they are left out of the project.
    expect(count([entity(''), entity('Book', '')], [link('', '', '')])).toBe(0)
    expect(
      count(
        [entity('Author', 'name'), entity('Book', 'title')],
        [
          link('Author', 'ONE_TO_MANY', 'Book'),
          link('Book', 'ONE_TO_MANY', 'Book'),
        ]
      )
    ).toBe(0)
  })

  it('should find entity names that break the project', () => {
    ;[
      'Order item',
      '1Book',
      'class',
      'Package',
      'Service',
      'Override',
      'Id',
    ].forEach(name => expect(count([entity(name)])).toBe(1))
    expect(count([entity('', 'title')])).toBe(1)
    expect(count([entity('Book'), entity('book')])).toBe(2)
    expect(count([{ className: 'Book', fields: [field('title')] }])).toBe(1)
    const date = { fieldName: 'at', classType: 'java.util.Date' }
    expect(count([{ className: 'Date', fields: [field('id'), date] }])).toBe(1)
  })

  it('should find an entity without a primary key', () => {
    const isbn = { ...field('isbn'), primaryKey: true }
    const nameless = { ...field(''), primaryKey: true }
    const of = fields => count([{ className: 'Book', fields }])
    expect(of([field('title'), isbn])).toBe(0)
    expect(of([field('title')])).toBe(1)
    expect(of([field('id'), nameless])).toBe(1)
  })

  it('should find names that the chosen options use', () => {
    const check = (className, name, values) =>
      findProblems({
        domainClassDescriptions: [
          { ...entity(className, name), generateRestController: true },
        ],
        ...values,
      }).count
    const optimistic = { dependencies: ['h2'], locking: 'OPTIMISTIC' }
    const pessimistic = { dependencies: ['h2'], locking: 'PESSIMISTIC' }
    expect(check('Book', 'version', optimistic)).toBe(1)
    expect(check('Version', 'name', optimistic)).toBe(1)
    expect(check('Version', 'version', pessimistic)).toBe(0)
    expect(check('Lock', 'name', pessimistic)).toBe(1)
    expect(check('Lock', 'version', { ...optimistic, dependencies: [] })).toBe(
      0
    )
    const mcp = { dependencies: ['spring-ai-mcp-server'] }
    expect(check('Component', 'name', mcp)).toBe(1)
    expect(check('Component', 'name', {})).toBe(0)
  })

  it('should find names that a GraphQL schema can not have', () => {
    const check = (names, generateGraphQlController = true) =>
      findProblems({
        domainClassDescriptions: names.map(([className, name = 'title']) => ({
          ...entity(className, name),
          generateGraphQlController,
        })),
      }).count
    const wrong = [
      ['Query'],
      ['Größe'],
      ['Book', 'größe'],
      ['Book', '__typename'],
    ]
    wrong.forEach(names => {
      expect(check([names])).toBe(1)
      expect(check([names], false)).toBe(0)
    })
    expect(check([['Book', 'query'], ['Bookinput'], ['Input']])).toBe(0)
    expect(check([['Book'], ['BookInput']])).toBe(1)
    expect(check([['Book'], ['BookInput']], false)).toBe(0)
  })

  it('should find what MongoDB can not have', () => {
    const typed = (className, type) => ({
      className,
      fields: [{ fieldName: 'id', classType: `java.${type}` }],
    })
    const check = (
      domainClassDescriptions,
      dependencies = ['data-mongodb'],
      associationDescriptions = [link('A_b', 'ONE_TO_MANY', 'Book')]
    ) =>
      findProblems({
        dependencies,
        domainClassDescriptions,
        associationDescriptions,
      }).count
    expect(check([entity('Document')])).toBe(1)
    expect(check([entity('Document')], ['h2'])).toBe(0)
    // Only for records that others link to
    expect(check([entity('A_b')])).toBe(0)
    expect(check([entity('A_b'), entity('Book')])).toBe(1)
    expect(check([entity('A_b'), entity('Book')], ['h2'])).toBe(0)
    const links = [link('User', 'ONE_TO_MANY', 'Book')]
    const checkKey = type =>
      check([typed('User', type), entity('Book')], undefined, links)
    expect(checkKey('time.LocalDate')).toBe(1)
    expect(checkKey('util.UUID')).toBe(0)
  })

  it('should find relationships between two databases', () => {
    const [author, book] = [entity('Author'), entity('Book')]
    const check = (...entities) =>
      findProblems({
        dependencies: ['h2', 'data-mongodb'],
        domainClassDescriptions: entities,
        associationDescriptions: [link('Author', 'ONE_TO_MANY', 'Book')],
      }).links[0]
    const move = item => ({ ...item, database: 'MONGODB' })
    expect(check(author, move(book))).toContain('in different databases')
    expect(check(move(author), move(book))).toBe('')
    expect(check(author, book)).toBe('')
  })

  it('should find DTOs that break the project', () => {
    const [author, book] = [entity('Author'), entity('Book', 'wait')]
    const check = (dto, use = 'BOTH') =>
      findProblems({
        domainClassDescriptions: [{ ...author, dtos: [{ use, ...dto }] }, book],
      }).entities[0].dtos[0]
    const ok = { name: '', fields: '' }
    expect(check({})).toEqual(ok)
    expect(check({ name: 'NewAuthor' })).toEqual(ok)
    ;['', 'New author', 'record!', 'class', 'List'].forEach(name =>
      expect(check({ name }).name).not.toBe('')
    )
    ;['Author', 'book', 'BookService', 'AuthorMcpService'].forEach(name =>
      expect(check({ name }).name).toBe('Another class has this name.')
    )
    const dtos = [{ use: 'RETURNED' }]
    const number = { ...field('id'), classType: 'java.lang.Long' }
    const find = item =>
      findProblems({ domainClassDescriptions: [{ ...item, dtos }] })
    expect(find(book).entities[0].dtos[0].fields).toContain('“wait”')
    expect(find(book).count).toBe(1)
    expect(find(entity('')).count).toBe(0)
    dtos[0] = { use: 'RECEIVED', fields: [] }
    expect(find(author).count).toBe(0)
    expect(find({ ...author, fields: [number] }).count).toBe(1)
  })

  it('should find field names that break the project', () => {
    ;['first name', '1st', 'class'].forEach(name =>
      expect(count([entity('Book', name)])).toBe(1)
    )
    const [book] = findProblems({
      domainClassDescriptions: [entity('Book', 'title', 'Title')],
    }).entities
    expect(book.fields).toEqual(['', '', 'Another field has this name.'])
    const typeless = { fieldName: 'title', classType: '' }
    expect(
      count([{ className: 'Book', fields: [field('id'), typeless] }])
    ).toBe(1)
  })

  it('should find relationships with a name that the other entity uses', () => {
    const check = (name, links) => count([entity('User'), entity(name)], links)
    ;['UserRepository', 'UserService'].forEach(name => {
      expect(check(name, [link('User', 'ONE_TO_MANY', name)])).toBe(1)
      expect(check(name, [link(name, 'MANY_TO_MANY', 'User')])).toBe(1)
      expect(check(name, [])).toBe(0)
    })
    expect(check('UserRole', [link('User', 'ONE_TO_MANY', 'UserRole')])).toBe(0)
  })

  it('should find relationships that add the same field twice', () => {
    const entities = [entity('Author', 'books'), entity('Book')]
    const oneToMany = link('Author', 'ONE_TO_MANY', 'Book')
    expect(
      findProblems({
        domainClassDescriptions: entities,
        associationDescriptions: [oneToMany],
      }).links
    ).toEqual(['This gives Author a second field called “books”.'])
    // Book already has this column for its author.
    expect(
      count([entity('Author'), entity('Book', 'authorId')], [oneToMany])
    ).toBe(1)
    expect(
      count([entity('Author', 'bookId'), entity('Book')], [oneToMany])
    ).toBe(0)
    const plain = [entity('Author'), entity('Book')]
    expect(count(plain, [oneToMany, oneToMany])).toBe(1)
    expect(
      count(plain, [oneToMany, link('Book', 'MANY_TO_ONE', 'Author')])
    ).toBe(1)
    expect(count(plain, [link('Book', 'ONE_TO_ONE', 'Book')])).toBe(1)
  })
})
