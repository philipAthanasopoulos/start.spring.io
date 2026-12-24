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
