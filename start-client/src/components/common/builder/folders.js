import { hasController } from './controllers'
import { getDtoName } from './dtos'
import { hasRest } from '../frontend/frontend'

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
const getShown = values => {
  const { domainClassDescriptions = [] } = values
  const entities = domainClassDescriptions
    .filter(entity => entity.className && hasController(entity))
    .map(entity => ({
      ...entity,
      generateRestController: hasRest(entity, values),
    }))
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
  const { className, dtos = [] } = entity
  const [folder, controller] = getController(entity)
  const folders = [
    [`controllers/${folder}`, [`${className}${controller}`]],
    ['domain', [className]],
    dtos.length > 0 && ['dtos', dtos.map(dto => getDtoName(entity, dto))],
    ['repositories', [`${className}Repository`]],
    values.architecture !== 'MVC' && ['services', [`${className}Service`]],
  ].filter(Boolean)
  const toFiles = names =>
    names
      .sort()
      .map(name =>
        name.startsWith(className)
          ? `«${className}»${name.slice(className.length)}.java`
          : `«${name}».java`
      )
  return values.packageStructure === 'BY_ENTITY'
    ? [
        {
          name: `«${className.toLowerCase()}»`,
          items: toFiles(folders.flatMap(([, names]) => names)),
        },
        ...others
          .slice(0, 2)
          .map(other => ({ name: other.className.toLowerCase() })),
      ]
    : folders.map(([name, names]) => ({ name, items: toFiles(names) }))
}
