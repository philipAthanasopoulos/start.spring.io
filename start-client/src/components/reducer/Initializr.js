import PropTypes from 'prop-types'
import get from 'lodash/get'
import set from 'lodash/set'
import union from 'lodash/union'
import without from 'lodash/without'
import React, { useReducer } from 'react'

import { controllers, isForAll, isMixed } from '../common/builder/controllers'
import {
  caches,
  getCache,
  hasMongo,
  mongodb,
  withoutUnusedSql,
} from '../common/builder/databases'
import { isToolsMixed, mcpServer } from '../common/builder/mcpTools'
import { getFrontend, hasPages } from '../common/frontend/frontend'
import { getShareUrl, parseParams } from '../utils/ApiUtils'
import { findKey } from '../utils/PrimaryKey'

export const defaultInitializrContext = {
  values: {
    project: '',
    language: '',
    database: '',
    cache: '',
    apiTemplate: '',
    boot: '',
    domainClassDescriptions: [
      {
        className: '',
        fields: [
          {
            fieldName: '',
            classType: '',
          },
        ],
        generateRestController: false,
        generateFrontendController: false,
        generateGraphQlController: false,
        useLombok: false,
      },
    ],
    associationDescriptions: [],
    meta: {
      name: '',
      group: '',
      artifact: '',
      description: '',
      packaging: '',
      packageName: '',
      java: '',
    },
    dependencies: [],
  },
  share: '',
  errors: {},
  warnings: {},
  database: '',
  useLombok: '',
}

const localStorage =
  typeof window !== 'undefined'
    ? window.localStorage
    : {
        getItem: () => {},
        setItem: () => {},
      }

const getJsonItem = key => {
  try {
    const item = localStorage.getItem(key)
    return item ? JSON.parse(item) : null
  } catch (e) {
    return null
  }
}

// Whether there is work in this browser that an example would replace.
export const hasSavedWork = () =>
  !!localStorage.getItem('database') ||
  localStorage.getItem('mongodb') === 'true' ||
  (getJsonItem('domainClassDescriptions') || []).some(
    ({ className, fields }) =>
      className ||
      (fields || []).some(({ fieldName }) => fieldName && fieldName !== 'id')
  )

// Entities that were saved before you could choose a key have none marked.
const markKey = entity => {
  const key = findKey(entity.fields || [])
  return key && !key.primaryKey
    ? {
        ...entity,
        fields: entity.fields.map(field =>
          field === key ? { ...field, primaryKey: true } : field
        ),
      }
    : entity
}

const getPersistedOrDefault = json => {
  const values = {
    project:
      localStorage.getItem('project') || get(json, 'defaultValues').project,
    language:
      localStorage.getItem('language') || get(json, 'defaultValues').language,
    boot: get(json, 'defaultValues').boot,
    domainClassDescriptions: (
      getJsonItem('domainClassDescriptions') ||
      get(json, 'defaultValues').domainClassDescriptions ||
      []
    ).map(markKey),
    associationDescriptions:
      getJsonItem('associationDescriptions') ||
      get(json, 'defaultValues').associationDescriptions ||
      [],
    meta: {
      name: get(json, 'defaultValues.meta').name,
      group: get(json, 'defaultValues.meta').group,
      artifact: get(json, 'defaultValues.meta').artifact,
      description: get(json, 'defaultValues.meta').description,
      packageName: get(json, 'defaultValues.meta').packageName,
      packaging:
        localStorage.getItem('packaging') ||
        get(json, 'defaultValues.meta').packaging,
      java:
        localStorage.getItem('java') || get(json, 'defaultValues.meta').java,
    },
    dependencies: [
      ...(localStorage.getItem('database')
        ? [localStorage.getItem('database'), 'data-jpa']
        : []),
      ...(localStorage.getItem('mongodb') === 'true' ? [mongodb.key] : []),
      ...(localStorage.getItem('mcpServer') === 'true' ? [mcpServer] : []),
      ...caches
        .map(({ key }) => key)
        .filter(key => key === localStorage.getItem('caching')),
    ],
    database: localStorage.getItem('database'),
    transactional: localStorage.getItem('transactional') === 'true',
    locking: localStorage.getItem('locking') || 'NONE',
    idStrategy: localStorage.getItem('idStrategy') || 'AUTO',
    cloud: localStorage.getItem('cloud') || 'NONE',
    databaseVersion: localStorage.getItem('databaseVersion') || '',
    mongodbVersion: localStorage.getItem('mongodbVersion') || '',
    webServer: localStorage.getItem('webServer') || 'TOMCAT',
    architecture: localStorage.getItem('architecture') || 'LAYERED',
    packageStructure: localStorage.getItem('packageStructure') || 'BY_LAYER',
    frontend: localStorage.getItem('frontend') || 'NONE',
    cssLibrary: localStorage.getItem('cssLibrary') || 'TAILWIND',
    palette: getJsonItem('palette') || [],
    logo: localStorage.getItem('logo') || '',
    useLombok: localStorage.getItem('useLombok') === 'true',
  }
  // Entities that were saved before there was a choice for all can differ.
  values.controllersPerEntity =
    localStorage.getItem('controllersPerEntity') === 'true' ||
    isMixed(values.domainClassDescriptions)
  const checks = ['project', 'language', 'meta.java', 'meta.packaging']
  checks.forEach(key => {
    const item = get(json, `lists.${key}`)?.find(
      it => it.key === get(values, key)
    )
    if (!item) {
      set(values, key, get(json, `defaultValues.${key}`))
    }
  })
  return values
}

const web = controllers.find(({ key }) => key === 'generateFrontendController')

// What new entities get, because all the others have it
const getShared = values => {
  const entities = get(values, 'domainClassDescriptions', [])
  return {
    ...Object.fromEntries(
      controllers.map(({ key }) => [key, isForAll(entities, key)])
    ),
    // The first one gets pages if they were chosen before.
    ...(entities.length === 0 && {
      [web.key]: getFrontend(values) !== 'NONE',
    }),
    mcpOperations: isToolsMixed(entities)
      ? undefined
      : get(entities, '0.mcpOperations'),
    useLombok: get(values, 'useLombok'),
    // Otherwise a new one would bring back an SQL database that is off.
    database:
      hasMongo(values) && isForAll(entities, 'database')
        ? 'MONGODB'
        : undefined,
  }
}

const persist = values => {
  ;[
    'project',
    'language',
    'database',
    'databaseVersion',
    'mongodbVersion',
    'locking',
    'idStrategy',
    'cloud',
    'webServer',
    'architecture',
    'packageStructure',
    'frontend',
    'cssLibrary',
  ].forEach(key => {
    if (get(values, key)) localStorage.setItem(key, get(values, key))
  })
  if (get(values, 'meta.packaging')) {
    localStorage.setItem('packaging', get(values, 'meta.packaging'))
  }
  if (get(values, 'meta.java')) {
    localStorage.setItem('java', get(values, 'meta.java'))
  }
  if (get(values, 'domainClassDescriptions')) {
    localStorage.setItem(
      'domainClassDescriptions',
      JSON.stringify(get(values, 'domainClassDescriptions'))
    )
  }
  if (get(values, 'associationDescriptions')) {
    localStorage.setItem(
      'associationDescriptions',
      JSON.stringify(get(values, 'associationDescriptions'))
    )
  }
  if (get(values, 'useLombok') !== undefined) {
    localStorage.setItem('useLombok', get(values, 'useLombok'))
  }
  if (get(values, 'controllersPerEntity') !== undefined) {
    localStorage.setItem(
      'controllersPerEntity',
      get(values, 'controllersPerEntity')
    )
  }
  if (get(values, 'transactional') !== undefined) {
    localStorage.setItem('transactional', get(values, 'transactional'))
  }
  if (get(values, 'palette')) {
    localStorage.setItem('palette', JSON.stringify(get(values, 'palette')))
  }
  try {
    localStorage.setItem('logo', get(values, 'logo', ''))
  } catch (e) {
    // There is no room for it, so it is only there until the page is closed.
  }
  localStorage.setItem('caching', get(getCache(values), 'key', ''))
  localStorage.setItem('mongodb', hasMongo(values))
  localStorage.setItem(
    'mcpServer',
    get(values, 'dependencies', []).includes(mcpServer)
  )
}

const withoutCaches = dependencies =>
  dependencies.filter(id => !caches.some(({ key }) => key === id))

// What a controller needs. Only the pages of Thymeleaf need Thymeleaf.
const setDependency = (values, { key, dependency }) => {
  const isUsed =
    key === web.key
      ? getFrontend(values) === 'THYMELEAF'
      : values.domainClassDescriptions.some(entity => entity[key])
  const dependencies = get(values, 'dependencies', [])
  return {
    ...values,
    dependencies:
      dependency && isUsed
        ? union(dependencies, [dependency])
        : without(dependencies, dependency),
  }
}

// For the entity at the index, or without one for all of them.
const setController = (values, controller, value, index) =>
  setDependency(
    {
      ...values,
      domainClassDescriptions: get(values, 'domainClassDescriptions', []).map(
        (entity, i) =>
          index === undefined || i === index
            ? { ...entity, [controller.key]: value }
            : entity
      ),
    },
    controller
  )

export function reducer(state, action) {
  switch (action.type) {
    case 'COMPLETE': {
      const json = get(action, 'payload')
      const values = getPersistedOrDefault(json)
      return {
        values,
        share: getShareUrl(values),
        errors: {},
        warnings: {},
      }
    }
    case 'UPDATE': {
      const changes = get(action, 'payload')
      let errors = { ...state.errors }
      let meta = { ...get(state, 'values.meta') }
      if (get(changes, 'meta')) {
        meta = { ...meta, ...get(changes, 'meta') }
      }
      if (get(changes, 'boot')) {
        const { boot, ...err } = errors
        errors = err
      }
      if (get(changes, 'meta.group') !== undefined) {
        set(
          meta,
          'packageName',
          `${get(meta, 'group')}.${get(meta, 'artifact')}`
        )
      }
      if (get(changes, 'meta.artifact') !== undefined) {
        set(
          meta,
          'packageName',
          `${get(meta, 'group')}.${get(meta, 'artifact')}`
        )
        set(meta, 'name', `${get(meta, 'artifact')}`)
      }

      const values = {
        ...get(state, 'values'),
        ...changes,
        meta,
      }

      if (get(changes, 'domainClassDescriptions')) {
        values.domainClassDescriptions = get(changes, 'domainClassDescriptions')
      }
      if (get(changes, 'associationDescriptions')) {
        values.associationDescriptions = get(changes, 'associationDescriptions')
      }

      persist(values)
      return { ...state, values, share: getShareUrl(values), errors }
    }
    case 'LOAD': {
      const params = get(action, 'payload.params')
      const lists = get(action, 'payload.lists')
      const { values, errors, warnings } = parseParams(
        state.values,
        params,
        lists
      )
      return { ...state, values, errors, warnings, share: getShareUrl(values) }
    }
    case 'ADD_DEPENDENCY': {
      const dependency = get(action, 'payload.id')
      const values = { ...get(state, 'values') }
      // It can be there already, but not in use.
      values.dependencies = union(get(values, 'dependencies'), [dependency])
      persist(values)
      return { ...state, values, share: getShareUrl(values) }
    }
    case 'REMOVE_DEPENDENCY': {
      const dependency = get(action, 'payload.id')
      const values = { ...get(state, 'values') }
      values.dependencies = [
        ...get(values, 'dependencies').filter(dep => dep !== dependency),
      ]
      persist(values)
      return { ...state, values, share: getShareUrl(values) }
    }
    case 'CLEAR_WARNINGS': {
      return { ...state, warnings: {} }
    }
    case 'ADD_DOMAIN_CLASS': {
      const values = { ...get(state, 'values') }
      const entities = get(values, 'domainClassDescriptions', [])
      const newDomainClass = {
        className: '',
        fields: [
          {
            fieldName: 'id',
            classType: 'java.lang.Long',
            primaryKey: true,
          },
        ],
        ...getShared(values),
      }
      values.domainClassDescriptions = [...entities, newDomainClass]
      persist(values)
      return { ...state, values, share: getShareUrl(values) }
    }
    case 'IMPORT_ENTITIES': {
      const { domainClassDescriptions, associationDescriptions } = get(
        action,
        'payload'
      )
      const { values: old } = state
      const values = {
        ...old,
        domainClassDescriptions: domainClassDescriptions.map(entity => ({
          ...entity,
          ...getShared(old),
        })),
        associationDescriptions,
      }
      persist(values)
      const imported = { ...state, values, share: getShareUrl(values) }
      return get(old, 'domainClassDescriptions', []).length > 0
        ? imported
        : reducer(imported, {
            type: 'SET_CONTROLLER',
            payload: { controller: controllers[0], value: true },
          })
    }
    case 'REMOVE_DOMAIN_CLASS': {
      const index = get(action, 'payload.index')
      const values = { ...get(state, 'values') }
      values.domainClassDescriptions = get(
        values,
        'domainClassDescriptions',
        []
      ).filter((_, i) => i !== index)
      persist(values)
      return { ...state, values, share: getShareUrl(values) }
    }
    case 'UPDATE_DOMAIN_CLASS': {
      const { index, field, value } = get(action, 'payload')
      const values = { ...get(state, 'values') }
      const updatedDescriptions = [
        ...get(values, 'domainClassDescriptions', []),
      ]
      updatedDescriptions[index] = {
        ...updatedDescriptions[index],
        [field]: value,
      }
      values.domainClassDescriptions = updatedDescriptions
      persist(values)
      return { ...state, values, share: getShareUrl(values) }
    }
    case 'ADD_FIELD': {
      const classIndex = get(action, 'payload.classIndex')
      const values = { ...get(state, 'values') }
      const updatedDescriptions = [
        ...get(values, 'domainClassDescriptions', []),
      ]
      const newField = { fieldName: '', classType: 'java.lang.String' }
      updatedDescriptions[classIndex] = {
        ...updatedDescriptions[classIndex],
        fields: [...updatedDescriptions[classIndex].fields, newField],
      }
      values.domainClassDescriptions = updatedDescriptions
      persist(values)
      return { ...state, values, share: getShareUrl(values) }
    }
    case 'REMOVE_FIELD': {
      const { classIndex, fieldIndex } = get(action, 'payload')
      const values = { ...get(state, 'values') }
      const updatedDescriptions = [
        ...get(values, 'domainClassDescriptions', []),
      ]
      updatedDescriptions[classIndex] = {
        ...updatedDescriptions[classIndex],
        fields: updatedDescriptions[classIndex].fields.filter(
          (_, i) => i !== fieldIndex
        ),
      }
      values.domainClassDescriptions = updatedDescriptions
      persist(values)
      return { ...state, values, share: getShareUrl(values) }
    }
    case 'UPDATE_FIELD': {
      const { classIndex, fieldIndex, field, value } = get(action, 'payload')
      const values = { ...get(state, 'values') }
      const updatedDescriptions = [
        ...get(values, 'domainClassDescriptions', []),
      ]
      updatedDescriptions[classIndex] = {
        ...updatedDescriptions[classIndex],
        fields: updatedDescriptions[classIndex].fields.map((f, i) =>
          i === fieldIndex ? { ...f, [field]: value } : f
        ),
      }
      values.domainClassDescriptions = updatedDescriptions
      persist(values)
      return { ...state, values, share: getShareUrl(values) }
    }
    case 'TOGGLE_LOMBOK': {
      const useLombok = get(action, 'payload.useLombok')
      const values = { ...get(state, 'values') }

      // Update all domain classes
      const updatedDescriptions = get(
        values,
        'domainClassDescriptions',
        []
      ).map(desc => {
        if (useLombok) {
          return { ...desc, useLombok: true }
        }
        const { useLombok: _, ...rest } = desc
        return rest
      })

      // Update dependencies
      let updatedDependencies = Array.isArray(values.dependencies)
        ? [...values.dependencies]
        : []
      const lombokId = 'lombok' // Use the correct dependency ID format
      if (useLombok) {
        if (!updatedDependencies.includes(lombokId)) {
          updatedDependencies.push(lombokId)
        }
      } else {
        updatedDependencies = updatedDependencies.filter(
          dep => dep !== lombokId
        )
      }

      values.domainClassDescriptions = updatedDescriptions
      values.dependencies = updatedDependencies
      values.useLombok = useLombok
      persist(values)
      return { ...state, values, share: getShareUrl(values) }
    }
    case 'SET_CONTROLLER': {
      const { controller, value, index } = get(action, 'payload')
      const values = setController(state.values, controller, value, index)
      persist(values)
      return { ...state, values, share: getShareUrl(values) }
    }
    case 'SET_FRONTEND': {
      const { frontend } = get(action, 'payload')
      const isOn = frontend !== 'NONE'
      const values = { ...state.values, frontend }
      const entities = get(values, 'domainClassDescriptions', [])
      // Who has pages stays the same, unless nobody would have them.
      const changed =
        entities.some(hasPages) === isOn
          ? setDependency(values, web)
          : setController(values, web, isOn)
      persist(changed)
      return { ...state, values: changed, share: getShareUrl(changed) }
    }
    case 'SET_CONTROLLERS_PER_ENTITY': {
      const { value } = get(action, 'payload')
      const entities = get(state, 'values.domainClassDescriptions', [])
      // Back to the same for all: what one entity has, they all get.
      const used = value
        ? []
        : controllers.filter(({ key }) => entities.some(entity => entity[key]))
      const values = {
        ...used.reduce(
          (result, controller) => setController(result, controller, true),
          state.values
        ),
        controllersPerEntity: value,
      }
      persist(values)
      return { ...state, values, share: getShareUrl(values) }
    }
    case 'ADD_ASSOCIATION': {
      const values = { ...get(state, 'values') }
      const newAssociation = {
        firstClassName: '',
        secondClassName: '',
        assotiationType: '',
      }
      values.associationDescriptions = [
        ...get(values, 'associationDescriptions', []),
        newAssociation,
      ]
      persist(values)
      return { ...state, values, share: getShareUrl(values) }
    }
    case 'REMOVE_ASSOCIATION': {
      const index = get(action, 'payload.index')
      const values = { ...get(state, 'values') }
      values.associationDescriptions = get(
        values,
        'associationDescriptions',
        []
      ).filter((_, i) => i !== index)
      persist(values)
      return { ...state, values, share: getShareUrl(values) }
    }
    case 'UPDATE_ASSOCIATION': {
      const { index, field, value } = get(action, 'payload')
      const values = { ...get(state, 'values') }
      const updatedAssociations = [
        ...get(values, 'associationDescriptions', []),
      ]
      updatedAssociations[index] = {
        ...updatedAssociations[index],
        [field]: value,
      }
      values.associationDescriptions = updatedAssociations
      persist(values)
      return { ...state, values, share: getShareUrl(values) }
    }
    case 'SELECT_DATABASE': {
      const database = get(action, 'payload.database')
      const values = { ...get(state, 'values') }

      // Define all database dependency IDs
      const databaseIds = [
        'postgresql',
        'mysql',
        'mariadb',
        'oracle',
        'db2',
        'sqlserver',
        'sqlite',
      ]
      const jpaId = 'data-jpa'

      // Remove existing database dependencies
      let updatedDependencies = get(values, 'dependencies', []).filter(
        dep => !databaseIds.includes(dep)
      )

      // Add new database dependency and JPA if a database is selected
      if (database && database !== '') {
        updatedDependencies.push(database)
        // Add JPA dependency if not already present
        if (!updatedDependencies.includes(jpaId)) {
          updatedDependencies.push(jpaId)
        }
      } else {
        // Remove what only works with a database when none is selected
        updatedDependencies = withoutCaches(updatedDependencies).filter(
          dep => dep !== jpaId
        )
      }

      values.database = database
      values.dependencies = updatedDependencies
      persist(values)
      return { ...state, values, share: getShareUrl(values) }
    }
    case 'SELECT_CACHE': {
      const cache = get(action, 'payload.cache')
      const values = { ...get(state, 'values') }
      values.dependencies = [
        ...withoutCaches(get(values, 'dependencies', [])),
        ...(cache ? [cache] : []),
      ]
      persist(values)
      return { ...state, values, share: getShareUrl(values) }
    }
    default:
      return state
  }
}

export const InitializrContext = React.createContext({
  ...defaultInitializrContext,
})

export function InitializrProvider({ children = null }) {
  const [state, dispatch] = useReducer(reducer, { ...defaultInitializrContext })
  const values = withoutUnusedSql(state.values)
  return (
    <InitializrContext.Provider value={{ ...state, values, dispatch }}>
      {children}
    </InitializrContext.Provider>
  )
}

InitializrProvider.propTypes = {
  children: PropTypes.node,
}
