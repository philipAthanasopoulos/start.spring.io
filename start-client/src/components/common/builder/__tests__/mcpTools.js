import getTools, { describeTools, hasTools, isToolsMixed } from '../mcpTools'

const field = (fieldName, classType) => ({ fieldName, classType })
const orderItem = {
  className: 'OrderItem',
  fields: [
    field('id', 'java.lang.Long'),
    field('quantity', 'java.lang.Integer'),
    field('', 'java.lang.String'),
    field('giftNote', 'java.lang.String'),
  ],
  generateRestController: true,
}

describe('getTools', () => {
  it('should name the tools like the API does', () => {
    expect(getTools(orderItem).map(({ name }) => name)).toEqual([
      'get-order-items',
      'get-order-item-by-id',
      'create-order-item',
      'update-order-item',
      'delete-order-item-by-id',
    ])
    expect(getTools({ ...orderItem, className: 'Category' })[0].name).toBe(
      'get-categories'
    )
  })

  it('should only have the chosen ones, always in the same order', () => {
    const mcpOperations = ['DELETE', 'GET_ALL']
    expect(
      getTools({ ...orderItem, mcpOperations }).map(({ name }) => name)
    ).toEqual(['get-order-items', 'delete-order-item-by-id'])
  })

  it('should ask in plain words', () => {
    expect(getTools(orderItem).map(({ ask }) => ask)).toEqual([
      'Show me all order items',
      'Find order item 2',
      'Add a new order item with gift note “gift note 4”',
      'Change the gift note of order item 2 to “gift note 4”',
      'Delete order item 2',
    ])
  })

  it('should create with every field but the id', () => {
    const [, , create] = getTools(orderItem)
    expect(create.values).toEqual([
      ['quantity', '2'],
      ['giftNote', 'gift note 4'],
    ])
    expect(create.rows[0][0]).toEqual(['id', '4'])
  })

  it('should create with a key that the database does not make', () => {
    const isbn = { ...field('isbn', 'java.lang.String'), primaryKey: true }
    const fields = [field('id', 'java.lang.Long'), isbn]
    const [, one, create] = getTools({ ...orderItem, fields })
    expect(one.values).toEqual([['isbn', '9780000000002']])
    expect(create.values).toEqual([
      ['isbn', '9780000000004'],
      ['id', '2'],
    ])
  })

  it('should only change one field in an update', () => {
    const { values, rows } = getTools(orderItem)[3]
    expect(values).toEqual([
      ['id', '2'],
      ['giftNote', 'gift note 4'],
    ])
    expect(rows).toEqual([
      [
        ['id', '2'],
        ['quantity', '3'],
        ['giftNote', 'gift note 4'],
      ],
    ])
  })

  it('should find the id wherever it is', () => {
    const fields = [...orderItem.fields].reverse()
    const [, one, create] = getTools({ ...orderItem, fields })
    expect(one.values).toEqual([['id', '2']])
    expect(create.values.map(([name]) => name)).toEqual([
      'giftNote',
      'quantity',
    ])
  })

  it('should ask and answer with the DTOs', () => {
    const order = {
      className: 'Order',
      fields: [
        field('id', 'java.lang.Long'),
        field('status', 'java.lang.String'),
        field('secret', 'java.lang.String'),
      ],
      generateRestController: true,
      dtos: [
        { use: 'RETURNED', fields: ['id', 'status'] },
        { use: 'RECEIVED', fields: ['secret', 'customerId'] },
      ],
    }
    const customer = {
      className: 'Customer',
      fields: [field('id', 'java.util.UUID')],
    }
    const values = {
      domainClassDescriptions: [order, customer],
      associationDescriptions: [
        {
          firstClassName: 'Customer',
          secondClassName: 'Order',
          assotiationType: 'ONE_TO_MANY',
        },
      ],
    }
    const names = pairs => pairs.map(([name]) => name)
    const [all, , create, update] = getTools(order, values)
    expect(names(all.rows[0])).toEqual(['id', 'status'])
    expect(create.values).toEqual([
      ['secret', 'secret 4'],
      ['customerId', '9b2d5b1a'],
    ])
    expect(names(create.rows[0])).toEqual(['id'])
    expect(update.values).toEqual([
      ['id', '2'],
      ['secret', 'secret 4'],
    ])
    expect(names(update.rows[0])).toEqual(['id', 'status'])
  })

  it('should let MongoDB make up a text for an id', () => {
    const fields = [
      field('id', 'java.lang.String'),
      field('name', 'java.lang.String'),
    ]
    const create = values => getTools({ ...orderItem, fields }, values)[2]
    expect(create({}).values.map(([name]) => name)).toEqual(['id', 'name'])
    expect(
      create({ dependencies: ['data-mongodb'] }).values.map(([name]) => name)
    ).toEqual(['name'])
  })

  it('should work with only an id', () => {
    const fields = [field('code', 'java.util.UUID')]
    const [all, , create, update, remove] = getTools({ ...orderItem, fields })
    expect(all.rows).toHaveLength(3)
    expect(create).toMatchObject({ ask: 'Add a new order item', values: [] })
    expect(update).toMatchObject({
      reply: 'There is nothing to change in order item 16fd2706.',
      rows: [],
    })
    expect(remove.values).toEqual([['code', '16fd2706']])
  })
})

describe('hasTools', () => {
  it('should need an operation', () => {
    expect(hasTools({ ...orderItem, mcpOperations: ['CREATE'] })).toBe(true)
    expect(hasTools({ ...orderItem, mcpOperations: [] })).toBe(false)
  })

  it('should need a controller', () => {
    expect(hasTools(orderItem)).toBe(true)
    expect(hasTools({ ...orderItem, generateRestController: false })).toBe(
      false
    )
  })
})

describe('the tools of several entities', () => {
  const withTools = mcpOperations => ({ ...orderItem, mcpOperations })

  it('should be described in a few words', () => {
    expect(describeTools(orderItem)).toBe('All tools')
    expect(describeTools(withTools(['GET_BY_ID', 'GET_ALL']))).toBe('Read only')
    expect(describeTools(withTools(['DELETE', 'GET_ALL']))).toBe(
      'Get all, Delete'
    )
    expect(
      describeTools(withTools(['GET_ALL', 'GET_BY_ID', 'CREATE', 'UPDATE']))
    ).toBe('All but Delete')
    expect(describeTools(withTools([]))).toBe('No tools')
  })

  it('should only be mixed if they differ', () => {
    const read = withTools(['GET_ALL', 'GET_BY_ID'])
    expect(isToolsMixed([])).toBe(false)
    expect(isToolsMixed([read, withTools(['GET_BY_ID', 'GET_ALL'])])).toBe(
      false
    )
    expect(isToolsMixed([read, orderItem])).toBe(true)
  })
})
