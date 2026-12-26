import { getProject, getShareUrl } from '../../../utils/ApiUtils'
import {
  getCache,
  getDatabase,
  getIdStrategy,
  isSqlOff,
  withoutUnusedSql,
} from '../databases'

const sql = ['postgresql', 'data-jpa', 'h2', 'cache-redis']
const create = (dependencies, ...databases) => ({
  dependencies,
  databaseVersion: '17',
  transactional: true,
  locking: 'PESSIMISTIC',
  domainClassDescriptions: databases.map((database, i) => ({
    className: `Entity${i}`,
    fields: [{ fieldName: 'id', classType: 'java.lang.Long' }],
    database,
  })),
})

describe('An SQL database next to MongoDB', () => {
  const both = [...sql, 'data-mongodb', 'web']

  it('should be off when all entities are in MongoDB', () => {
    const off = withoutUnusedSql(create(both, 'MONGODB', 'MONGODB'))
    expect(off.dependencies).toEqual(['data-mongodb', 'web'])
    expect(getDatabase(off)).toBeUndefined()
    expect(getCache(off)).toBeUndefined()
    // It stays off after it is hidden, and with MongoDB alone.
    expect(isSqlOff(off)).toBe(true)
    expect(isSqlOff(create(['data-mongodb'], undefined))).toBe(true)
  })

  it('should stay as long as something can be in it', () => {
    ;[
      create(both, 'MONGODB', undefined),
      create(both),
      create(['data-mongodb']),
      create(sql, 'MONGODB'),
    ].forEach(values => {
      expect(isSqlOff(values)).toBe(false)
      expect(withoutUnusedSql(values)).toBe(values)
    })
    // One without a name is not an entity yet.
    const values = create(both, 'MONGODB', undefined)
    values.domainClassDescriptions[1].className = ''
    expect(isSqlOff(values)).toBe(true)
  })

  it('should not be sent or shared when it is off', () => {
    fetch.resetMocks()
    fetch.mockResponseOnce(JSON.stringify({}))
    const values = create(both, 'MONGODB')
    getProject(withoutUnusedSql(values), [])
    const sent = JSON.parse(fetch.mock.calls[0][1].body)
    expect(sent).toMatchObject({ transactional: false, locking: 'NONE' })
    expect(sent.databaseVersion).toBeUndefined()
    ;[...sql, 'jpa'].forEach(id => expect(sent.dependencies).not.toContain(id))
    expect(getShareUrl(values)).toMatch(/&dependencies=data-mongodb,web$/)
  })
})

describe('The strategy for ids', () => {
  it('should only be one that the database has', () => {
    const get = (idStrategy, ...dependencies) =>
      getIdStrategy({ idStrategy, dependencies })
    expect(get('SEQUENCE', 'postgresql', 'data-mongodb')).toBe('SEQUENCE')
    expect(get('SEQUENCE', 'mysql')).toBe('AUTO')
    expect(get('IDENTITY', 'sqlite')).toBe('IDENTITY')
    expect(get('IDENTITY', 'data-mongodb')).toBe('AUTO')
    expect(get(undefined, 'h2')).toBe('AUTO')
  })
})
