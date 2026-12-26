import writeClasses from '../writeClasses'

const entity = {
  className: 'Author',
  fields: [
    { fieldName: 'code', classType: 'java.util.UUID', primaryKey: true },
  ],
  generateRestController: true,
}

const write = options =>
  writeClasses({
    architecture: 'LAYERED',
    domainClassDescriptions: [{ className: '', fields: [] }, entity],
    locking: 'NONE',
    ...options,
  }).map(({ name, code }) => [name, code.match(/«(.+?)»/g)])

describe('writeClasses', () => {
  it('should show what every choice adds', () => {
    expect(write()).toEqual([])
    expect(write({ hasCache: true, locking: 'OPTIMISTIC' })).toEqual([
      ['Author.java', ['«@Cacheable»', '«@Version»']],
    ])
    expect(write({ isTransactional: true, locking: 'PESSIMISTIC' })).toEqual([
      ['AuthorService.java', ['«@Transactional»']],
      ['AuthorRepository.java', ['«@Lock»']],
    ])
  })

  it('should show how the numbers of ids are made', () => {
    const id = { fieldName: 'id', classType: 'java.lang.Long' }
    const domainClassDescriptions = [{ ...entity, fields: [id] }]
    const options = { idStrategy: 'IDENTITY', domainClassDescriptions }
    expect(write(options)).toEqual([
      ['Author.java', ['«GenerationType.IDENTITY»']],
    ])
    expect(write({ ...options, idStrategy: 'AUTO' })).toEqual([])
    // Hibernate makes the others itself.
    expect(write({ idStrategy: 'IDENTITY' })).toEqual([])
  })

  it('should have the transactions in the class that saves', () => {
    const options = { isTransactional: true, architecture: 'MVC' }
    expect(write(options)).toEqual([
      ['AuthorController.java', ['«@Transactional»']],
    ])
    const domainClassDescriptions = [
      { ...entity, generateRestController: false },
    ]
    expect(write({ ...options, domainClassDescriptions })).toEqual([])
    expect(write({ isTransactional: true, domainClassDescriptions })).toEqual(
      []
    )
  })

  it('should have the type of the primary key', () => {
    const [{ code }] = writeClasses({
      domainClassDescriptions: [entity],
      isTransactional: true,
    })
    expect(code).toContain('Author author,\n    UUID id)')
  })

  it('should have the DTOs in the controller', () => {
    const writeUpdate = architecture =>
      writeClasses({
        architecture,
        domainClassDescriptions: [
          { ...entity, dtos: [{ use: 'RETURNED' }, { use: 'RECEIVED' }] },
        ],
        isTransactional: true,
      })[0].code
    expect(writeUpdate('MVC')).toContain(
      'AuthorResponse updateAuthor(\n    @RequestBody AuthorRequest dto,'
    )
    expect(writeUpdate('LAYERED')).toContain(
      'Author updateAuthor(\n    Author author,'
    )
  })

  it('should show the documents next to the tables', () => {
    const page = {
      className: 'Page',
      database: 'MONGODB',
      fields: [{ fieldName: 'id', classType: 'java.lang.String' }],
    }
    const options = {
      domainClassDescriptions: [page, entity],
      locking: 'OPTIMISTIC',
    }
    const documents = [
      ['Page.java', ['«@Document»', '«@Version»']],
      ['PageRepository.java', ['«MongoRepository»']],
    ]
    expect(write({ ...options, dependencies: ['h2', 'data-mongodb'] })).toEqual(
      [['Author.java', ['«@Version»']], ...documents]
    )
    // Without another database it has them all.
    expect(write({ ...options, dependencies: ['data-mongodb'] })).toEqual(
      documents
    )
    expect(write({ ...options, dependencies: ['h2'] })).toEqual([
      ['Page.java', ['«@Version»']],
    ])
  })

  it('should have nothing without entities', () => {
    expect(write({ hasCache: true, domainClassDescriptions: [] })).toEqual([])
  })
})
