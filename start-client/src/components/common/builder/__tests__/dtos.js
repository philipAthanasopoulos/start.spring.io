import {
  addDto,
  findDto,
  getChoices,
  getDtoFields,
  getDtoName,
  getDtoNames,
  needsKey,
  renameInDtos,
  renameLinked,
} from '../dtos'

const field = (fieldName, type = 'lang.String') => ({
  fieldName,
  classType: `java.${type}`,
})
const customer = { className: 'Customer', fields: [field('id', 'lang.Long')] }
const product = { className: 'Product', fields: [field('id', 'lang.Long')] }
const order = {
  className: 'Order',
  fields: [field('id', 'lang.Long'), field('status'), field('')],
}
const link = (firstClassName, secondClassName, assotiationType) => ({
  firstClassName,
  secondClassName,
  assotiationType,
})
const values = {
  domainClassDescriptions: [customer, product, order],
  associationDescriptions: [
    link('Customer', 'Order', 'ONE_TO_MANY'),
    link('Order', 'Product', 'MANY_TO_MANY'),
    link('Order', 'Gone', 'ONE_TO_ONE'),
    link('Order', 'Customer', ''),
  ],
}

describe('the names of DTOs', () => {
  it('should follow the entity until they get one of their own', () => {
    expect(
      ['BOTH', 'RECEIVED', 'RETURNED'].map(use => getDtoName(order, { use }))
    ).toEqual(['OrderDto', 'OrderRequest', 'OrderResponse'])
    expect(getDtoName(order, { use: 'BOTH', name: 'Basket' })).toBe('Basket')
    expect(getDtoName(order, { use: 'BOTH', name: '' })).toBe('')
  })

  it('should only be there for entities with a name', () => {
    const dtos = [{ use: 'BOTH' }]
    expect(
      getDtoNames({
        domainClassDescriptions: [
          { className: '', fields: [], dtos },
          customer,
          { ...order, dtos },
        ],
      })
    ).toEqual(['OrderDto'])
    expect(getDtoNames({})).toEqual([])
  })
})

describe('the fields of DTOs', () => {
  it('should be those of the entity and the keys of its links', () => {
    expect(getChoices(order, values)).toEqual([
      'id',
      'status',
      'customerId',
      'productIds',
    ])
    expect(getChoices(customer, values)).toEqual(['id'])
  })

  it('should be all of them until some are chosen', () => {
    const get = dto => getDtoFields(order, dto, values)
    expect(get({ use: 'BOTH' })).toEqual(getChoices(order, values))
    expect(get({ use: 'RETURNED', fields: ['customerId', 'gone'] })).toEqual([
      'id',
      'customerId',
    ])
    expect(get({ use: 'RECEIVED' })).toEqual([
      'status',
      'customerId',
      'productIds',
    ])
    expect(get({ use: 'RECEIVED', fields: ['id'] })).toEqual(['id'])
    expect(get({ use: 'RECEIVED', fields: [] })).toEqual([])
  })

  it('should have a key that the database does not fill in', () => {
    const received = { use: 'RECEIVED' }
    const page = { className: 'Page', fields: [field('id')] }
    expect(needsKey(order, received, values)).toBe(false)
    expect(needsKey(order, { use: 'BOTH' }, values)).toBe(true)
    expect(needsKey(page, received, values)).toBe(true)
    expect(needsKey(page, received, { dependencies: ['data-mongodb'] })).toBe(
      false
    )
  })
})

describe('addDto', () => {
  it('should have one DTO for each direction at most', () => {
    const [first] = addDto()
    expect(first).toEqual({ use: 'BOTH' })
    const fields = ['id']
    expect(addDto([{ ...first, fields }])).toEqual([
      { use: 'RETURNED', fields },
      { use: 'RECEIVED' },
    ])
    expect(addDto([{ use: 'RECEIVED', fields }])).toEqual([
      { use: 'RECEIVED', fields },
      { use: 'RETURNED' },
    ])
  })

  it('should make them easy to find', () => {
    const [both] = addDto()
    expect(findDto({ dtos: [both] }, 'RECEIVED')).toBe(both)
    const [returned, received] = addDto([both])
    expect(findDto({ dtos: [returned, received] }, 'RECEIVED')).toBe(received)
    expect(findDto({ dtos: [returned] }, 'RECEIVED')).toBeUndefined()
    expect(findDto({}, 'RETURNED')).toBeUndefined()
  })
})

describe('new names', () => {
  const dtos = [
    { use: 'RETURNED', fields: ['status', 'customerId', 'productIds'] },
    { use: 'RECEIVED' },
  ]

  it('should be used in the DTOs', () => {
    expect(renameInDtos({ ...order, dtos }, 'status', 'state').dtos).toEqual([
      { use: 'RETURNED', fields: ['state', 'customerId', 'productIds'] },
      { use: 'RECEIVED' },
    ])
    expect(renameInDtos(order, 'status', 'state')).toBe(order)
  })

  it('should also change the keys of links', () => {
    const domainClassDescriptions = [customer, product, { ...order, dtos }]
    const rename = (from, to) =>
      renameLinked({ ...values, domainClassDescriptions }, from, to)[2].dtos[0]
        .fields
    expect(rename('Customer', 'Client')).toEqual([
      'status',
      'clientId',
      'productIds',
    ])
    expect(rename('Product', 'Item')).toEqual([
      'status',
      'customerId',
      'itemIds',
    ])
    expect(rename('Order', 'Basket')).toEqual(dtos[0].fields)
  })
})
