import { readExample, schemas } from '../Import'

describe('Import', () => {
  it.each(Object.keys(schemas))(
    'should draw the same classes for %s',
    database => {
      const { domainClassDescriptions, associationDescriptions } =
        readExample(database)
      expect(
        domainClassDescriptions.map(({ className, fields }) => [
          className,
          ...fields.map(field => `${field.fieldName} ${field.classType}`),
        ])
      ).toEqual([
        [
          'Customer',
          'id java.lang.Long',
          'fullName java.lang.String',
          'since java.time.LocalDate',
        ],
        ['Order', 'id java.lang.Long', 'total java.math.BigDecimal'],
      ])
      expect(associationDescriptions).toEqual([
        {
          firstClassName: 'Customer',
          assotiationType: 'ONE_TO_MANY',
          secondClassName: 'Order',
        },
      ])
    }
  )
})
