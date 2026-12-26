// The field that the API takes as the primary key: the one that is marked, or
// else the one called “id”.
export const findKey = fields =>
  fields.find(({ primaryKey }) => primaryKey) ||
  fields.find(({ fieldName }) => fieldName === 'id')

// Like the API, which lets the database fill in keys of these types. MongoDB
// also makes up a text for a key that is called “id”.
export const isGenerated = ({ fieldName, classType }, isDocument = false) =>
  /\.(Long|Integer|Short|BigInteger|UUID)$/.test(classType) ||
  (isDocument && fieldName === 'id' && classType === 'java.lang.String')
