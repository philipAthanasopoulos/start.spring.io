import { hasController } from './controllers'

// The folder and the class of a controller, by the key of the API
const controllerFiles = {
  generateRestController: ['api', 'Controller'],
  generateFrontendController: ['web', 'WebController'],
  generateGraphQlController: ['graphql', 'GraphQlController'],
}

const example = ['User', 'Order'].map(className => ({
  className,
  generateRestController: true,
}))

// The entities to show the choices with, which need a controller to have all
// the layers
const getShown = ({ domainClassDescriptions = [] }) => {
  const entities = domainClassDescriptions.filter(
    entity => entity.className && hasController(entity)
  )
  return entities.length > 0 ? entities : example
}

const getController = entity =>
  controllerFiles[Object.keys(controllerFiles).find(key => entity[key])]

// The way of a request to the database. The services are what the third layer
// adds.
export const getLayers = values => {
  const [entity] = getShown(values)
  const { className } = entity
  const hasServices = values.architecture !== 'MVC'
  return values.packageStructure === 'BY_ENTITY'
    ? [
        {
          name: className.toLowerCase(),
          items: [
            `${className}${getController(entity)[1]}.java`,
            hasServices && `«${className}Service».java`,
            `${className}Repository.java`,
          ].filter(Boolean),
        },
      ]
    : [
        { name: 'controllers' },
        hasServices && { name: '«services»' },
        { name: 'repositories' },
      ].filter(Boolean)
}

// Where the classes of an entity go
export const getStructure = values => {
  const [entity, ...others] = getShown(values)
  const { className } = entity
  const [folder, controller] = getController(entity)
  const files = [
    [`controllers/${folder}`, controller],
    ['domain', ''],
    ['repositories', 'Repository'],
    values.architecture !== 'MVC' && ['services', 'Service'],
  ]
    .filter(Boolean)
    .map(([name, suffix]) => [name, `«${className}»${suffix}.java`])
  return values.packageStructure === 'BY_ENTITY'
    ? [
        {
          name: `«${className.toLowerCase()}»`,
          items: files.map(([, file]) => file).sort(),
        },
        ...others
          .slice(0, 2)
          .map(other => ({ name: other.className.toLowerCase() })),
      ]
    : files.map(([name, file]) => ({ name, items: [file] }))
}
