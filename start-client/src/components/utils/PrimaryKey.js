// The field that the API takes as the primary key: the one that is marked, or
// else the one called “id”.
export const findKey = fields =>
  fields.find(({ primaryKey }) => primaryKey) ||
  fields.find(({ fieldName }) => fieldName === 'id')

// Like the API, which lets the database fill in keys of these types.
export const isGenerated = ({ classType }) =>
  /\.(Long|Integer|Short|BigInteger|UUID)$/.test(classType)
