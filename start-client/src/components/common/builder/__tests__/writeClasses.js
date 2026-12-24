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

  it('should have nothing without entities', () => {
    expect(write({ hasCache: true, domainClassDescriptions: [] })).toEqual([])
  })
})
