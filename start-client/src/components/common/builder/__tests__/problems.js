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
    ;['Order item', '1Book', 'class', 'Package', 'Service', 'Id'].forEach(
      name => expect(count([entity(name)])).toBe(1)
    )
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

  it('should find relationships that add the same field twice', () => {
    const entities = [entity('Author', 'books'), entity('Book')]
    const oneToMany = link('Author', 'ONE_TO_MANY', 'Book')
    expect(
      findProblems({
        domainClassDescriptions: entities,
        associationDescriptions: [oneToMany],
      }).links
    ).toEqual(['This gives Author a second field called “books”.'])
    const plain = [entity('Author'), entity('Book')]
    expect(count(plain, [oneToMany, oneToMany])).toBe(1)
    expect(
      count(plain, [oneToMany, link('Book', 'MANY_TO_ONE', 'Author')])
    ).toBe(1)
    expect(count(plain, [link('Book', 'ONE_TO_ONE', 'Book')])).toBe(1)
  })
})
