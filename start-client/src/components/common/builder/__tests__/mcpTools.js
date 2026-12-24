import getTools, { hasTools } from '../mcpTools'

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
      'get-orderitems',
      'get-orderitem-by-id',
      'create-orderitem',
      'delete-orderitem-by-id',
    ])
    expect(getTools({ ...orderItem, className: 'Category' })[0].name).toBe(
      'get-categories'
    )
  })

  it('should ask in plain words', () => {
    expect(getTools(orderItem).map(({ ask }) => ask)).toEqual([
      'Show me all order items',
      'Find order item 2',
      'Add a new order item with gift note “gift note 4”',
      'Delete order item 2',
    ])
  })

  it('should create with every field but the id', () => {
    expect(getTools(orderItem)[2].values).toEqual([
      ['quantity', '2'],
      ['giftNote', 'gift note 4'],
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

  it('should work with only an id', () => {
    const fields = [field('code', 'java.util.UUID')]
    const [all, , create, remove] = getTools({ ...orderItem, fields })
    expect(all.rows).toHaveLength(3)
    expect(create).toMatchObject({ ask: 'Add a new order item', values: [] })
    expect(remove.values).toEqual([['code', '16fd2706']])
  })
})

describe('hasTools', () => {
  it('should need a controller', () => {
    expect(hasTools(orderItem)).toBe(true)
    expect(hasTools({ ...orderItem, generateRestController: false })).toBe(
      false
    )
  })
})
