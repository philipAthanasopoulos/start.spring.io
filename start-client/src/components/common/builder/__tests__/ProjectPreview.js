import { getFolders } from '../ProjectPreview'

const entity = (className, generateRestController = true) => ({
  className,
  fields: [],
  generateRestController,
})

describe('getFolders', () => {
  it('should have a folder for every layer that is in the project', () => {
    const domainClassDescriptions = [entity('User', false), entity('Order')]
    expect(getFolders({ domainClassDescriptions })).toEqual([
      'controllers',
      'domain',
      'repositories',
      'services',
    ])
    expect(
      getFolders({
        domainClassDescriptions,
        dependencies: ['spring-ai-mcp-server'],
        packageStructure: 'BY_LAYER',
      })
    ).toContain('mcpServices')
    expect(
      getFolders({ domainClassDescriptions, architecture: 'MVC' })
    ).toEqual(['controllers', 'domain', 'repositories'])
    expect(
      getFolders({
        domainClassDescriptions: [
          { ...entity('User', false), dtos: [{ use: 'BOTH' }] },
        ],
      })
    ).toEqual(['domain', 'dtos', 'repositories'])
    expect(
      getFolders({ domainClassDescriptions: [entity('User', false)] })
    ).toEqual(['domain', 'repositories'])
  })

  it('should have a folder for every entity', () => {
    const get = (...names) =>
      getFolders({
        packageStructure: 'BY_ENTITY',
        domainClassDescriptions: names.map(name => entity(name)),
      })
    expect(get('User', '', 'OrderItem')).toEqual(['user', 'orderitem'])
    expect(get('A', 'B', 'C', 'D', 'E')).toHaveLength(5)
    expect(get('A', 'B', 'C', 'D', 'E', 'F')).toEqual([
      'a',
      'b',
      'c',
      'd',
      '... 2 more',
    ])
  })

  it('should have nothing without entities', () => {
    expect(getFolders({})).toEqual([])
    expect(getFolders({ domainClassDescriptions: [entity('')] })).toEqual([])
    expect(getFolders({ packageStructure: 'BY_ENTITY' })).toEqual([])
  })
})
