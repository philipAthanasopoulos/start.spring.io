import lowerFirst from 'lodash/lowerFirst'
import { BiLeftArrowAlt, BiRightArrowAlt, BiTransferAlt } from 'react-icons/bi'

import { findKey, isGenerated } from '../../utils/PrimaryKey'
import { isInMongo } from './databases'
import { getLinkKey, getLinks } from './links'

// What the controllers do with a DTO. The keys are those of the API, which also
// uses the ends for the names.
export const uses = [
  {
    key: 'BOTH',
    text: 'Request & response',
    end: 'Dto',
    Icon: BiTransferAlt,
  },
  { key: 'RECEIVED', text: 'Request', end: 'Request', Icon: BiRightArrowAlt },
  { key: 'RETURNED', text: 'Response', end: 'Response', Icon: BiLeftArrowAlt },
]

export const findUse = ({ use }) => uses.find(({ key }) => key === use)

// It follows the name of the entity until it gets one of its own.
export const getDtoName = ({ className }, dto) =>
  dto.name ?? `${className}${findUse(dto).end}`

export const getDtoNames = ({ domainClassDescriptions = [] }) =>
  domainClassDescriptions
    .filter(({ className }) => className)
    .flatMap(entity => (entity.dtos || []).map(dto => getDtoName(entity, dto)))

// What a DTO of this entity can have: its fields, and the keys of the records
// that it is linked to.
export const getChoices = ({ className, fields }, values) => [
  ...new Set([
    ...fields.map(({ fieldName }) => fieldName).filter(Boolean),
    ...getLinks(values)
      .map(getLinkKey)
      .filter(({ owner }) => owner === className)
      .map(({ name }) => name),
  ]),
]

// Without its key nobody can ask for a record again, or say which one they send.
export const needsKey = (entity, { use }, values) =>
  use !== 'RECEIVED' ||
  !isGenerated(findKey(entity.fields) || {}, isInMongo(entity, values))

// A DTO has everything until something is chosen, and what is added later is
// not in it by itself. A key that the database fills in is only sent when it is
// asked for.
export const getDtoFields = (entity, dto, values) => {
  const key = findKey(entity.fields)?.fieldName
  return getChoices(entity, values).filter(name => {
    if (name === key && needsKey(entity, dto, values)) return true
    return dto.fields ? dto.fields.includes(name) : name !== key
  })
}

// What controllers receive or return: a DTO, or without one the entity itself.
export const findDto = ({ dtos = [] }, use) =>
  dtos.find(dto => dto.use === use || dto.use === 'BOTH')

// With a second one, the first is only for one of the two directions.
export const addDto = ([first] = []) => {
  if (!first) return [{ use: 'BOTH' }]
  return first.use === 'RECEIVED'
    ? [first, { use: 'RETURNED' }]
    : [{ ...first, use: 'RETURNED' }, { use: 'RECEIVED' }]
}

export const renameInDtos = (entity, from, to) =>
  (entity.dtos || []).some(({ fields = [] }) => fields.includes(from))
    ? {
        ...entity,
        dtos: entity.dtos.map(dto =>
          dto.fields
            ? {
                ...dto,
                fields: dto.fields.map(name => (name === from ? to : name)),
              }
            : dto
        ),
      }
    : entity

// The keys of linked records are named after their entity, so they take over
// its new name.
export const renameLinked = (
  { domainClassDescriptions = [], associationDescriptions = [] },
  from,
  to
) =>
  domainClassDescriptions.map(entity =>
    associationDescriptions
      .map(getLinkKey)
      .filter(
        ({ owner, target }) => owner === entity.className && target === from
      )
      .reduce(
        (result, { name }) =>
          renameInDtos(result, name, lowerFirst(to) + name.slice(from.length)),
        entity
      )
  )
