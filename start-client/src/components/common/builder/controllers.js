// The keys are those of the API.
export const controllers = [
  { key: 'generateRestController', text: 'REST', dependency: 'web' },
  { key: 'generateFrontendController', text: 'Web', dependency: 'thymeleaf' },
  { key: 'generateGraphQlController', text: 'GraphQL' },
]

export const hasController = entity =>
  controllers.some(({ key }) => entity[key])

export const isForAll = (entities, key) =>
  entities.length > 0 && entities.every(entity => entity[key])

export const isMixed = entities =>
  controllers.some(
    ({ key }) =>
      entities.some(entity => entity[key]) && !isForAll(entities, key)
  )

export const hasGraphQl = ({ domainClassDescriptions = [] }) =>
  domainClassDescriptions.some(
    ({ className, generateGraphQlController }) =>
      className && generateGraphQlController
  )

export const listNames = names => new Intl.ListFormat('en-GB').format(names)

export const count = (number, noun, nouns = `${noun}s`) =>
  `${number} ${number === 1 ? noun : nouns}`

// The entities that are linked to this one, but are not in the GraphQL API.
export const findLeftOut = (
  { className, generateGraphQlController },
  { domainClassDescriptions = [], associationDescriptions = [] }
) => {
  if (!className || !generateGraphQlController) return []
  const linked = associationDescriptions.flatMap(
    ({ firstClassName, secondClassName, assotiationType }) =>
      assotiationType && [firstClassName, secondClassName].includes(className)
        ? [firstClassName, secondClassName]
        : []
  )
  return domainClassDescriptions
    .filter(
      entity =>
        entity.className &&
        linked.includes(entity.className) &&
        !entity.generateGraphQlController
    )
    .map(entity => entity.className)
}
