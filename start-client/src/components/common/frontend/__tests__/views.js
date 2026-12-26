import bootstrap from '../bootstrap.json'
import tailwind from '../tailwind.json'
import { describe as describePages, getViews, toLabel, toTitle } from '../views'

const field = (fieldName, type) => ({ fieldName, classType: `java.${type}` })
const customer = { className: 'Customer', fields: [field('id', 'lang.Long')] }
const orderItem = {
  className: 'OrderItem',
  fields: [
    field('id', 'lang.Long'),
    field('giftNote', 'lang.String'),
    field('', 'lang.String'),
    field('paid', 'lang.Boolean'),
    field('orderedAt', 'time.LocalDateTime'),
  ],
}
const values = {
  domainClassDescriptions: [customer, orderItem],
  associationDescriptions: [
    {
      firstClassName: 'Customer',
      secondClassName: 'OrderItem',
      assotiationType: 'ONE_TO_MANY',
    },
  ],
}
const names = fields => fields.map(({ name }) => name).join()

describe('the pages', () => {
  it('should have the names and addresses of the API', () => {
    const page = describePages(orderItem, values)
    expect(getViews(page).map(({ path, title }) => [path, title])).toEqual([
      ['/', undefined],
      ['/orderitems', 'Order items'],
      ['/orderitems/2', 'Order item 2'],
      ['/orderitems/add', 'Add order item'],
      ['/orderitems/edit/2', 'Edit order item 2'],
    ])
    expect(page.shown.map(({ label, input }) => `${label}: ${input}`)).toEqual([
      'ID: number',
      'Gift note: text',
      'Paid: checkbox',
      'Ordered at: datetime-local',
    ])
  })

  it('should only ask for what the project receives', () => {
    const page = describePages(orderItem, values)
    expect(names(page.added)).toBe('giftNote,paid,orderedAt')
    expect(names(page.edited)).toBe('giftNote,paid,orderedAt')

    const withKey = {
      ...orderItem,
      fields: orderItem.fields.map(item => ({
        ...item,
        primaryKey: item.fieldName === 'giftNote',
      })),
    }
    const own = describePages(withKey, values)
    expect(names(own.added)).toBe('id,giftNote,paid,orderedAt')
    expect(names(own.edited)).toBe('id,paid,orderedAt')

    const dtos = [
      { use: 'RETURNED', fields: ['id', 'giftNote'] },
      { use: 'RECEIVED', fields: ['giftNote', 'paid', 'customerId'] },
    ]
    const lean = describePages({ ...orderItem, dtos }, values)
    expect(names(lean.shown)).toBe('id,giftNote')
    expect(names(lean.added)).toBe('giftNote,paid,customerId')
    expect(names(lean.edited)).toBe('giftNote')
  })

  it('should have words that people can read', () => {
    expect(
      ['id', 'firstName', 'authorId', 'categoryIds', 'paid', 'valid'].map(
        toLabel
      )
    ).toEqual([
      'ID',
      'First name',
      'Author ID',
      'Category IDs',
      'Paid',
      'Valid',
    ])
    expect(['my-shop', 'demo', '', undefined].map(toTitle)).toEqual([
      'My shop',
      'Demo',
      'Demo',
      'Demo',
    ])
  })

  it('should have the same parts in both libraries', () => {
    expect(Object.keys(bootstrap)).toEqual(Object.keys(tailwind))
  })
})
