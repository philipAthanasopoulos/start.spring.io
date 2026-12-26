import lowerFirst from 'lodash/lowerFirst'

import kinds from '../UmlGraph/kinds'
import plural from '../UmlGraph/plural'

// The relationships that end up in the project. The others are not finished, or
// one of their entities is gone.
export const getLinks = ({
  domainClassDescriptions: entities = [],
  associationDescriptions: links = [],
}) => {
  const names = new Set(entities.map(({ className }) => className))
  return links.filter(
    ({ firstClassName, secondClassName, assotiationType }) =>
      firstClassName &&
      secondClassName &&
      kinds[assotiationType] &&
      names.has(firstClassName) &&
      names.has(secondClassName)
  )
}

// Like the API: a link is saved with the entity that has the key of the other
// one, or of many others.
export const getLinkKey = ({
  firstClassName,
  secondClassName,
  assotiationType,
}) => {
  const [owner, target] =
    assotiationType === 'ONE_TO_MANY'
      ? [secondClassName, firstClassName]
      : [firstClassName, secondClassName]
  const end = assotiationType === 'MANY_TO_MANY' ? 'Ids' : 'Id'
  return { owner, target, name: `${lowerFirst(target)}${end}` }
}

// The field that a link adds to each of its entities
export const getLinkFields = ({
  firstClassName,
  secondClassName,
  assotiationType,
}) => {
  const [first, second] = kinds[assotiationType]
  const name = (entity, many) =>
    many === '*' ? plural(lowerFirst(entity)) : lowerFirst(entity)
  return [
    [firstClassName, name(secondClassName, second)],
    [secondClassName, name(firstClassName, first)],
  ]
}
