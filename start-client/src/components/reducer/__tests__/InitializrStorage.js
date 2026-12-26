import { controllers } from '../../common/builder/controllers'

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
  it('should keep the MCP server and the choices without a dependency', () => {
    const id = 'spring-ai-mcp-server'
    const added = reducer(state, { type: 'ADD_DEPENDENCY', payload: { id } })
    const payload = {
      transactional: true,
      locking: 'OPTIMISTIC',
      cloud: 'AWS',
      databaseVersion: '17',
      architecture: 'MVC',
      packageStructure: 'BY_ENTITY',
    }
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
    // The same ones, each of them once
    expect(complete().dependencies).toEqual(both.values.dependencies)
    const none = select(both, 'SELECT_CACHE', { cache: '' })
    expect(none.values.dependencies).toEqual(['mysql', 'data-jpa'])
    expect(complete().dependencies).not.toContain('cache-caffeine')
    expect(
      select(both, 'SELECT_DATABASE', { database: '' }).values.dependencies
    ).toEqual([])
  })

  it('should give a new entity the tools that all the others have', () => {
    const add = from => reducer(from, { type: 'ADD_DOMAIN_CLASS' })
    const setTools = (from, index, value) =>
      reducer(from, {
        type: 'UPDATE_DOMAIN_CLASS',
        payload: { index, field: 'mcpOperations', value },
      })
    const read = ({ values }) =>
      values.domainClassDescriptions.map(({ mcpOperations }) => mcpOperations)
    const one = setTools(add(state), 0, ['GET_ALL'])
    const two = add(one)
    expect(read(two)).toEqual([['GET_ALL'], ['GET_ALL']])
    expect(read(add(setTools(two, 1, [])))[2]).toBe(undefined)
  })

  it('should set the controllers for all entities, or for each one', () => {
    const [rest, web, graphQl] = controllers
    const go = (from, type, payload) => reducer(from, { type, payload })
    const read = ({ domainClassDescriptions }) =>
      domainClassDescriptions.map(entity =>
        controllers
          .filter(({ key }) => entity[key])
          .map(({ text }) => text)
          .join()
      )
    const first = go(state, 'ADD_DOMAIN_CLASS')
    expect(read(first.values)).toEqual([''])
    const both = go(first, 'SET_CONTROLLER', { controller: rest, value: true })
    const all = go(both, 'ADD_DOMAIN_CLASS')
    expect(read(all.values)).toEqual(['REST', 'REST'])
    expect(all.values.dependencies).toEqual(['web'])
    expect(complete().controllersPerEntity).toBe(false)

    const each = go(all, 'SET_CONTROLLERS_PER_ENTITY', { value: true })
    expect(read(each.values)).toEqual(['REST', 'REST'])
    expect(complete().controllersPerEntity).toBe(true)
    const set = (from, controller, value, index) =>
      go(from, 'SET_CONTROLLER', { controller, value, index })
    const one = set(set(each, graphQl, true, 1), rest, false, 0)
    expect(read(one.values)).toEqual(['', 'REST,GraphQL'])
    expect(one.values.dependencies).toEqual(['web'])
    expect(set(one, rest, false, 1).values.dependencies).toEqual([])
    expect(read(go(one, 'ADD_DOMAIN_CLASS').values)[2]).toBe('')

    // What was in use stays, and what someone added is left alone.
    one.values.dependencies.push(web.dependency)
    const same = go(one, 'SET_CONTROLLERS_PER_ENTITY', { value: false })
    expect(read(same.values)).toEqual(['REST,GraphQL', 'REST,GraphQL'])
    expect(same.values.dependencies).toEqual(['web', 'thymeleaf'])
    expect(complete().controllersPerEntity).toBe(false)
  })

  it('should keep the differences of entities that were saved before', () => {
    const save = (...values) =>
      saved.set(
        'domainClassDescriptions',
        JSON.stringify(
          values.map(generateRestController => ({
            fields: [],
            generateRestController,
          }))
        )
      )
    save(true, false)
    expect(complete().controllersPerEntity).toBe(true)
    save(true, true)
    expect(complete().controllersPerEntity).toBe(false)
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
