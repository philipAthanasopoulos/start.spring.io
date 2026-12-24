import { findLeftOut, hasController, hasGraphQl, isMixed } from '../controllers'

const entity = (className, generateGraphQlController) => ({
  className,
  generateGraphQlController,
})
const link = (firstClassName, secondClassName) => ({
  firstClassName,
  secondClassName,
  assotiationType: 'ONE_TO_MANY',
})

describe('controllers', () => {
  it('should know an entity that only has a GraphQL controller', () => {
    expect(hasController(entity('Book', true))).toBe(true)
    expect(hasController(entity('Book'))).toBe(false)
    expect(hasGraphQl({ domainClassDescriptions: [entity('Book')] })).toBe(
      false
    )
    expect(
      hasGraphQl({
        domainClassDescriptions: [entity('Tag'), entity('B', true)],
      })
    ).toBe(true)
  })

  it('should know entities that do not have the same controllers', () => {
    expect(isMixed([])).toBe(false)
    expect(isMixed([entity('Book', false), entity('Tag')])).toBe(false)
    expect(isMixed([entity('Book', true), entity('Tag', true)])).toBe(false)
    expect(isMixed([entity('Book', true), entity('Tag')])).toBe(true)
  })

  it('should find the links that the GraphQL API leaves out', () => {
    const book = entity('Book', true)
    const values = {
      domainClassDescriptions: [
        book,
        entity('Author'),
        entity('Tag', true),
        entity('Shop'),
        entity(''),
      ],
      associationDescriptions: [
        link('Author', 'Book'),
        link('Book', 'Tag'),
        link('Book', 'Book'),
        link('Author', 'Shop'),
        { ...link('Book', 'Shop'), assotiationType: '' },
        link('Book', ''),
      ],
    }
    expect(findLeftOut(book, values)).toEqual(['Author'])
    expect(findLeftOut(entity('Author'), values)).toEqual([])
    expect(findLeftOut(book, {})).toEqual([])
  })
})
