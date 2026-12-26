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
      idStrategy: 'IDENTITY',
      cloud: 'AWS',
      databaseVersion: '17',
      mongodbVersion: '8.0',
      webServer: 'JETTY',
      architecture: 'MVC',
      packageStructure: 'BY_ENTITY',
    }
    reducer(added, { type: 'UPDATE', payload })
    expect(complete()).toMatchObject({ ...payload, dependencies: [id] })
    reducer(added, { type: 'REMOVE_DEPENDENCY', payload: { id } })
    expect(complete().dependencies).toEqual([])
  })

  it('should keep MongoDB, alone or next to another database', () => {
    const payload = { id: 'data-mongodb' }
    const added = reducer(state, { type: 'ADD_DEPENDENCY', payload })
    expect(complete()).toMatchObject({
      dependencies: ['data-mongodb'],
      webServer: 'TOMCAT',
    })
    const both = reducer(added, {
      type: 'SELECT_DATABASE',
      payload: { database: 'mysql' },
    })
    expect(complete().dependencies).toEqual([
      'mysql',
      'data-jpa',
      'data-mongodb',
    ])
    reducer(both, { type: 'REMOVE_DEPENDENCY', payload })
    expect(complete().dependencies).toEqual(['mysql', 'data-jpa'])
  })

  it('should put a new entity in MongoDB, if all the others are there', () => {
    const add = (database, dependencies) => {
      const values = {
        dependencies,
        domainClassDescriptions: [{ className: 'Book', fields: [], database }],
      }
      const added = reducer({ values }, { type: 'ADD_DOMAIN_CLASS' }).values
      return added.domainClassDescriptions[1].database
    }
    expect(add('MONGODB', ['mysql', 'data-mongodb'])).toBe('MONGODB')
    expect(add(undefined, ['mysql', 'data-mongodb'])).toBeUndefined()
    expect(add('MONGODB', ['mysql'])).toBeUndefined()
  })

  it('should add a dependency only once', () => {
    const payload = { id: 'data-jpa' }
    const added = reducer(state, { type: 'ADD_DEPENDENCY', payload })
    const again = reducer(added, { type: 'ADD_DEPENDENCY', payload })
    expect(again.values.dependencies).toEqual(['data-jpa'])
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

  it('should import entities, with what all the others had', () => {
    const payload = {
      domainClassDescriptions: [
        { className: 'Film', fields: [] },
        { className: 'Actor', fields: [] },
      ],
      associationDescriptions: [
        {
          firstClassName: 'Actor',
          assotiationType: 'MANY_TO_MANY',
          secondClassName: 'Film',
        },
      ],
    }
    const load = old =>
      reducer(
        { ...state, values: { ...state.values, useLombok: true, ...old } },
        { type: 'IMPORT_ENTITIES', payload }
      ).values
    const first = load({ domainClassDescriptions: [] })
    expect(first.dependencies).toEqual(['web'])
    expect(first.domainClassDescriptions).toMatchObject([
      { className: 'Film', generateRestController: true, useLombok: true },
      { className: 'Actor', generateRestController: true, useLombok: true },
    ])
    expect(JSON.parse(saved.get('domainClassDescriptions'))).toEqual(
      first.domainClassDescriptions
    )
    expect(JSON.parse(saved.get('associationDescriptions'))).toEqual(
      payload.associationDescriptions
    )
    const next = load({
      domainClassDescriptions: [
        {
          className: 'Book',
          fields: [],
          generateFrontendController: true,
          mcpOperations: ['GET_ALL'],
        },
      ],
      associationDescriptions: [],
    })
    expect(next.associationDescriptions).toEqual(
      payload.associationDescriptions
    )
    expect(next.domainClassDescriptions).toHaveLength(2)
    next.domainClassDescriptions.forEach(entity =>
      expect(entity).toMatchObject({
        generateRestController: false,
        generateFrontendController: true,
        mcpOperations: ['GET_ALL'],
      })
    )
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

  it('should give all entities pages, or none', () => {
    const go = (from, type, payload) => reducer(from, { type, payload })
    const choose = (from, frontend) => go(from, 'SET_FRONTEND', { frontend })
    const read = ({ values }) => [
      values.domainClassDescriptions
        .map(entity => (entity.generateFrontendController ? 'yes' : 'no'))
        .join(),
      values.dependencies.join(),
    ]
    // Chosen first, so new entities get them.
    const start = {
      ...state,
      values: {
        ...state.values,
        domainClassDescriptions: [],
        dependencies: [],
      },
    }
    const react = choose(start, 'REACT')
    const two = go(go(react, 'ADD_DOMAIN_CLASS'), 'ADD_DOMAIN_CLASS')
    expect(read(two)).toEqual(['yes,yes', ''])
    expect(complete().frontend).toBe('REACT')
    expect(read(choose(two, 'THYMELEAF'))).toEqual(['yes,yes', 'thymeleaf'])
    expect(read(choose(choose(two, 'THYMELEAF'), 'VUE'))).toEqual([
      'yes,yes',
      '',
    ])
    expect(read(choose(two, 'NONE'))).toEqual(['no,no', ''])
    expect(read(choose(choose(two, 'NONE'), 'THYMELEAF'))).toEqual([
      'yes,yes',
      'thymeleaf',
    ])
    // Who has them stays the same.
    const web = controllers.find(({ text }) => text === 'Web')
    const payload = { controller: web, value: false, index: 0 }
    const one = go(two, 'SET_CONTROLLER', payload)
    expect(read(choose(one, 'THYMELEAF'))).toEqual(['no,yes', 'thymeleaf'])
  })

  it('should keep the look of the pages', () => {
    const payload = {
      cssLibrary: 'BOOTSTRAP',
      palette: ['#111111', '#222222', '#333333'],
      logo: 'data:image/png;base64,AA',
    }
    expect(complete()).toMatchObject({
      frontend: 'NONE',
      cssLibrary: 'TAILWIND',
      palette: [],
      logo: '',
    })
    reducer(state, { type: 'UPDATE', payload })
    expect(complete()).toMatchObject(payload)
    reducer(state, { type: 'UPDATE', payload: { logo: '' } })
    expect(complete().logo).toBe('')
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
