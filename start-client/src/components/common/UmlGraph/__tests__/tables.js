import kinds from '../kinds'
import toTables, { columnTypes } from '../tables'
import typeOptions from '../../builder/typeOptions.json'

const entity = (name, ...fields) => ({
  name,
  fields: [['id', 'Long'], ...fields],
})

const draw = (names, ...links) =>
  toTables(
    names.map(name => entity(name)),
    links.map(([from, kind, to]) => ({
      from: names.indexOf(from),
      to: names.indexOf(to),
      kind: kinds[kind],
    }))
  )

const write = ({ name, columns }) =>
  `${name} (${columns.map(column => column.name).join(', ')})`

// The names here are the ones Hibernate gives in a generated project.
describe('toTables', () => {
  it('should name tables and columns like the generated project', () => {
    const { tables } = toTables(
      [
        entity('Book', ['publishedOn', 'LocalDate'], ['price', 'BigDecimal']),
        entity('OrderItem', ['fUUID', 'UUID'], ['fBigDecimal', 'BigDecimal']),
      ],
      []
    )
    expect(tables).toEqual([
      {
        name: 'books',
        columns: [
          { name: 'id', type: 'bigint', key: 'PK' },
          { name: 'published_on', type: 'date', key: '' },
          { name: 'price', type: 'numeric', key: '' },
        ],
      },
      {
        name: 'orderitems',
        columns: [
          { name: 'id', type: 'bigint', key: 'PK' },
          { name: 'fuuid', type: 'uuid', key: '' },
          { name: 'f_big_decimal', type: 'numeric', key: '' },
        ],
      },
    ])
  })

  it('should put the foreign key where the generated project has it', () => {
    const { tables, links } = draw(
      ['Person', 'Box', 'Bus', 'Day', 'Category', 'Dish'],
      ['Person', 'ONE_TO_ONE', 'Box'],
      ['Bus', 'MANY_TO_ONE', 'Day'],
      ['Category', 'ONE_TO_MANY', 'Category'],
      ['Category', 'ONE_TO_MANY', 'Dish']
    )
    expect(tables.map(write)).toEqual([
      'persons (id, box_id)',
      'boxes (id)',
      'buses (id, day_id)',
      'days (id)',
      'categories (id, category_id)',
      'dishes (id, category_id)',
    ])
    expect(tables[0].columns[1]).toEqual({
      name: 'box_id',
      type: 'bigint',
      key: 'FK',
    })
    expect(links.map(({ ends }) => ends)).toEqual([
      ['maybe', 'maybe'],
      ['many', 'maybe'],
      ['maybe', 'many'],
      ['maybe', 'many'],
    ])
  })

  it('should link to the primary key that was chosen', () => {
    const fields = [
      ['id', 'Long'],
      ['isbn', 'String'],
    ]
    const { tables } = toTables(
      [{ name: 'Book', key: 'isbn', fields }, entity('Review')],
      [{ from: 1, to: 0, kind: kinds.MANY_TO_ONE }]
    )
    expect(tables[0].columns.map(({ key }) => key)).toEqual(['', 'PK'])
    expect(tables[1].columns[1]).toEqual({
      name: 'book_id',
      type: 'varchar',
      key: 'FK',
    })
  })

  it('should split the words of a foreign key', () => {
    const { tables } = draw(
      ['OrderItem', 'Dish'],
      ['OrderItem', 'ONE_TO_MANY', 'Dish']
    )
    expect(write(tables[1])).toBe('dishes (id, order_item_id)')
  })

  it('should give many to many a table of its own', () => {
    const { tables, links } = draw(
      ['OrderItem', 'Dish'],
      ['OrderItem', 'MANY_TO_MANY', 'Dish']
    )
    expect(tables.map(write)).toEqual([
      'orderitems (id)',
      'dishes (id)',
      'orderitems_dishes (order_items_id, dishes_id)',
    ])
    expect(links).toEqual([
      { from: 0, to: 2, ends: ['one', 'many'] },
      { from: 2, to: 1, ends: ['many', 'one'] },
    ])
  })

  it('should not repeat a column', () => {
    const { tables } = draw(
      ['Author', 'Book'],
      ['Author', 'ONE_TO_MANY', 'Book'],
      ['Book', 'MANY_TO_ONE', 'Author']
    )
    expect(tables.map(write)).toEqual(['authors (id)', 'books (id, author_id)'])
  })

  it('should keep an entity without a name', () => {
    expect(draw(['']).tables.map(write)).toEqual(['Unnamed (id)'])
  })

  it('should know every type that can be chosen', () => {
    typeOptions
      .flatMap(({ values }) => values)
      .forEach(({ value }) =>
        expect(columnTypes).toHaveProperty(value.split('.').pop())
      )
  })
})

describe('toTables for MongoDB', () => {
  const document = (name, ...fields) => ({
    ...entity(name, ...fields),
    isDocument: true,
  })

  it('should have collections with the names of the fields', () => {
    const { tables } = toTables(
      [
        document('OrderItem', ['paidAt', 'Instant'], ['code', 'UUID']),
        { ...document('Note'), fields: [['id', 'String']] },
        { ...document('Book'), key: 'isbn', fields: [['isbn', 'String']] },
      ],
      []
    )
    expect(tables.map(write)).toEqual([
      'orderitems (_id, paidAt, code)',
      'notes (_id)',
      'books (_id)',
    ])
    expect(
      tables.map(({ columns }) => columns.map(({ type }) => type))
    ).toEqual([['long', 'date', 'binData'], ['objectId'], ['string']])
  })

  it('should have the keys of linked records in the one that saves them', () => {
    const { tables, links } = toTables(
      ['Author', 'Book', 'OrderItem', 'Passport'].map(name => document(name)),
      [
        { from: 0, to: 1, kind: kinds.ONE_TO_MANY },
        { from: 1, to: 2, kind: kinds.MANY_TO_MANY },
        { from: 0, to: 3, kind: kinds.ONE_TO_ONE },
      ]
    )
    expect(tables.map(write)).toEqual([
      'authors (_id, passport)',
      'books (_id, author, orderItems)',
      'orderitems (_id)',
      'passports (_id)',
    ])
    expect(tables[1].columns[2].type).toBe('long[]')
    expect(links.map(({ ends }) => ends)).toEqual([
      ['maybe', 'many'],
      ['many', 'many'],
      ['maybe', 'maybe'],
    ])
  })
})
