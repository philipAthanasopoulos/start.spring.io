// How many there are at each end of a relationship, and its name.
const kinds = {
  ONE_TO_ONE: ['1', '1', 'One to one'],
  ONE_TO_MANY: ['1', '*', 'One to many'],
  MANY_TO_ONE: ['*', '1', 'Many to one'],
  MANY_TO_MANY: ['*', '*', 'Many to many'],
}

// Arrows point at the "many", unless there are many at both ends.
export const hasArrow = (kind, end) =>
  kind[end] === '*' && kind[1 - end] === '1'

export default kinds
