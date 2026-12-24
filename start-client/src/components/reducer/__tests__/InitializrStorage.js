const saved = new Map()
let reducer

beforeAll(async () => {
  // The reducer looks for this once, when it is loaded.
  global.window = {
    localStorage: {
      getItem: key => (saved.has(key) ? saved.get(key) : null),
      setItem: (key, value) => saved.set(key, `${value}`),
    },
  }
  reducer = (await import('../Initializr')).reducer
})

afterAll(() => {
  delete global.window
})

beforeEach(() => saved.clear())

const state = { values: { meta: {}, dependencies: [] }, errors: {} }
const complete = () =>
  reducer(state, {
    type: 'COMPLETE',
    payload: { defaultValues: { meta: {} } },
  }).values

describe('What is saved in the browser', () => {
  it('should keep the MCP server, transactions and locking', () => {
    const id = 'spring-ai-mcp-server'
    const added = reducer(state, { type: 'ADD_DEPENDENCY', payload: { id } })
    const payload = { transactional: true, locking: 'OPTIMISTIC' }
    reducer(added, { type: 'UPDATE', payload })
    expect(complete()).toMatchObject({ ...payload, dependencies: [id] })
    reducer(added, { type: 'REMOVE_DEPENDENCY', payload: { id } })
    expect(complete().dependencies).toEqual([])
  })

  it('should keep one cache, as long as there is a database', () => {
    const select = (from, type, payload) => reducer(from, { type, payload })
    const database = select(state, 'SELECT_DATABASE', { database: 'mysql' })
    const redis = select(database, 'SELECT_CACHE', { cache: 'cache-redis' })
    const both = select(redis, 'SELECT_CACHE', { cache: 'cache-caffeine' })
    expect(both.values.dependencies).toEqual([
      'mysql',
      'data-jpa',
      'cache-caffeine',
    ])
    expect(complete().dependencies).toContain('cache-caffeine')
    const none = select(both, 'SELECT_CACHE', { cache: '' })
    expect(none.values.dependencies).toEqual(['mysql', 'data-jpa'])
    expect(complete().dependencies).not.toContain('cache-caffeine')
    expect(
      select(both, 'SELECT_DATABASE', { database: '' }).values.dependencies
    ).toEqual([])
  })

  it('should mark the primary key of older entities', () => {
    const getMarked = fields => {
      saved.set(
        'domainClassDescriptions',
        JSON.stringify([{ className: 'Book', fields }])
      )
      return complete().domainClassDescriptions[0].fields.map(
        ({ primaryKey }) => !!primaryKey
      )
    }
    const title = { fieldName: 'title' }
    const id = { fieldName: 'id' }
    expect(getMarked([title, id])).toEqual([false, true])
    expect(getMarked([{ ...title, primaryKey: true }, id])).toEqual([
      true,
      false,
    ])
    expect(getMarked([title])).toEqual([false])
  })
})
