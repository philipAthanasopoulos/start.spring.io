import get from 'lodash/get'
import pickBy from 'lodash/pickBy'
import querystring from 'querystring'
import set from 'lodash/set'

import Extend from '../../Extend.json'
import { isInRange, parseReleases, parseVersion } from './Version'

const PROPERTIES_MAPPING_URL = {
  type: 'project',
  language: 'language',
  platformVersion: 'boot',
  packaging: 'meta.packaging',
  jvmVersion: 'meta.java',
  groupId: 'meta.group',
  artifactId: 'meta.artifact',
  name: 'meta.name',
  description: 'meta.description',
  packageName: 'meta.packageName',
  dependencies: 'dependencies',
}

export const getInfo = function getInfo(url) {
  return new Promise((resolve, reject) => {
    fetch(`${url}`, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.initializr.v2.2+json',
      },
    })
      .then(
        response => response.json(),
        () => {
          reject()
          return null
        }
      )
      .then(data => {
        if (data) {
          resolve(data)
        }
      })
  })
}

export const getShareUrl = values => {
  const props = {}
  Object.keys(PROPERTIES_MAPPING_URL).forEach(key => {
    const key2 = get(PROPERTIES_MAPPING_URL, key)
    const value = get(values, key2)
    if (key !== 'dependencies') {
      set(props, key, value)
    }
  })
  let params = `${querystring.stringify(props)}`
  if (get(values, 'dependencies', []).length > 0) {
    params = `${params}&dependencies=${get(values, 'dependencies').join(',')}`
  } else {
    params = `${params}&dependencies=`
  }
  return params
}

export const isValidParams = params => {
  return (
    Object.keys(params)
      .map(entry => {
        return !!get(PROPERTIES_MAPPING_URL, entry, null)
      })
      .filter(item => !!item).length > 0
  )
}

export const parseParams = (values, queryParams, lists) => {
  const errors = {}
  const warnings = {}
  if (isValidParams(queryParams)) {
    Object.keys(queryParams).forEach(entry => {
      const key = get(PROPERTIES_MAPPING_URL, entry)
      if (key) {
        const value = get(queryParams, entry, '').toLowerCase()
        switch (key) {
          case 'project':
          case 'language':
          case 'meta.packaging':
          case 'meta.java': {
            const list = get(lists, key, [])
            const res = list.find(a => a.key.toLowerCase() === value)
            if (res) {
              set(values, key, res.key)
            } else {
              const currentValue = list.find(
                a => a.key.toLowerCase() === get(values, key)
              )
              set(warnings, key, {
                value: get(queryParams, entry, ''),
                select: currentValue.text,
              })
            }
            break
          }
          case 'boot': {
            const list = get(lists, key, [])
            const res = list.find(a => a.key.toLowerCase() === value)
            let error = false
            if (res) {
              set(values, key, res.key)
            } else {
              error = true
              let versionMajor = value
              if (versionMajor.indexOf('.x') === -1) {
                versionMajor = get(parseVersion(versionMajor), 'major', '')
              }
              if (versionMajor.indexOf('.x') > -1) {
                const releases = parseReleases(list).filter(
                  release =>
                    release.major.toLowerCase() === versionMajor.toLowerCase()
                )
                if (releases.length > 0) {
                  const release = releases.reduce((p, c) => {
                    if (p.qualify > c.qualify) {
                      return p
                    }
                    if (p.qualify === c.qualify) {
                      if (p.minor > c.minor) {
                        return p
                      }
                    }
                    return c
                  }, releases[0])

                  if (release) {
                    error = false
                    set(values, key, release.version)
                    const currentValue = list.find(
                      a => a.key.toLowerCase() === release.version.toLowerCase()
                    )
                    set(warnings, key, {
                      value: get(queryParams, entry, ''),
                      select: currentValue.text,
                    })
                  }
                }
              }
            }
            if (error) {
              set(errors, 'boot', {
                value: get(queryParams, entry, ''),
              })
            }
            break
          }
          case 'dependencies': {
            const depsWarning = []
            const newVal = value
              .split(',')
              .filter(item => !!item)
              .map(item => {
                const dep = get(lists, 'dependencies').find(
                  d => d.id === item.trim()
                )
                if (dep) {
                  return dep.id
                }
                depsWarning.push(item)
                return null
              })
              .filter(item => !!item)

            if (depsWarning.length > 0) {
              set(warnings, key, {
                value: depsWarning.join(', '),
              })
            }
            set(values, key, newVal)
            break
          }
          default:
            set(values, key, get(queryParams, entry, ''))
        }
      }
    })
  }
  return {
    values,
    errors,
    warnings,
  }
}

export const getLists = json => {
  const deps = []
  get(json, 'dependencies.values', []).forEach(group => {
    group.values.forEach(item => {
      const extend = Extend.find(it => it.id === get(item, 'id', ''))
      const val = {
        id: `${get(item, 'id', '')}`,
        name: `${get(item, 'name', '')}`,
        group: `${group.name}`,
        description: `${get(item, 'description', '')}`,
        versionRange: `${get(item, 'versionRange', '')}`,
        versionRequirement: `${get(item, 'versionRange', '')}`,
        weight: get(extend, 'weight', 50),
      }
      deps.push(val)
    })
  })
  return {
    project: get(json, 'type.values', [])
      .filter(type => type.action === '/starter.zip')
      .map(type => ({
        key: `${type.id}`,
        text: `${type.name}`,
      })),
    language: get(json, 'language.values', []).map(language => ({
      key: `${language.id}`,
      text: `${language.name}`,
    })),
    boot: get(json, 'bootVersion.values', []).map(boot => ({
      key: `${boot.id}`,
      text: `${boot.name}`,
    })),
    meta: {
      java: get(json, 'javaVersion.values', []).map(java => ({
        key: `${java.id}`,
        text: `${java.name}`,
      })),
      packaging: get(json, 'packaging.values', []).map(packaging => ({
        key: `${packaging.id}`,
        text: `${packaging.name}`,
      })),
    },
    dependencies: deps,
  }
}

export const getDefaultValues = json => {
  return {
    project: get(json, 'type.default'),
    language: get(json, 'language.default'),
    boot: get(json, 'bootVersion.default'),
    meta: {
      name: get(json, 'name.default'),
      group: get(json, 'groupId.default'),
      artifact: get(json, 'artifactId.default'),
      description: get(json, 'description.default'),
      packaging: get(json, 'packaging.default'),
      packageName: get(json, 'packageName.default'),
      java: get(json, 'javaVersion.default'),
    },
    dependencies: [],
  }
}

export const getConfig = json => {
  return {
    lists: getLists(json),
    defaultValues: getDefaultValues(json),
  }
}

export const isValidDependency = function isValidDependency(boot, dependency) {
  if (!dependency) {
    return false
  }
  return get(dependency, 'versionRange')
    ? isInRange(boot, get(dependency, 'versionRange'))
    : true
}

export const getProject = function getProject(url, values, config) {
  return new Promise((resolve, reject) => {
    const details = {
      type: get(values, 'project'),
      language: get(values, 'language'),
      bootVersion: get(values, 'boot'),
      baseDir: get(values, 'meta.artifact'),
      groupId: get(values, 'meta.group'),
      artifactId: get(values, 'meta.artifact'),
      name: get(values, 'meta.name'),
      description: get(values, 'meta.description'),
      packageName: get(values, 'meta.packageName'),
      packaging: get(values, 'meta.packaging'),
      javaVersion: get(values, 'meta.java'),
    }
    // The API has its own defaults, but only for what is left out.
    const params = querystring.stringify(
      pickBy(details, value => value !== undefined)
    )
    let paramsDependencies = get(values, 'dependencies', [])
      .map(dependency => {
        const dep = config.find(it => it.id === dependency)
        return isValidDependency(get(values, 'boot'), dep) ? dependency : null
      })
      .filter(dep => !!dep)
      .join(',')

    // add thymeleaf, web, lombok, jpa
    paramsDependencies = paramsDependencies
      ? `${paramsDependencies},thymeleaf,web,lombok,jpa`
      : 'thymeleaf,web,lombok,jpa'

    if (paramsDependencies) {
      paramsDependencies = `&dependencies=${paramsDependencies}`
    }
    // add domain class descriptions, the API refuses blank rows
    const domainClassDescriptions = get(values, 'domainClassDescriptions', [])
      .filter(
        ({ className, fields }) =>
          className ||
          fields.some(({ fieldName }) => fieldName && fieldName !== 'id')
      )
      .map((domainClass, index) => {
        const fields = domainClass.fields
          .filter(({ fieldName }) => fieldName)
          .map(
            (field, fieldIndex) =>
              `domainClassDescriptions%5B${index}%5D.fields%5B${fieldIndex}%5D.fieldName=${
                field.fieldName
              }&domainClassDescriptions%5B${index}%5D.fields%5B${fieldIndex}%5D.classType=${
                field.classType
              }${
                field.type
                  ? `&domainClassDescriptions%5B${index}%5D.fields%5B${fieldIndex}%5D.type=${field.type}`
                  : ''
              }`
          )
          .join('&')
        if (domainClass.generateRestController === undefined)
          domainClass.generateRestController = false
        if (domainClass.generateFrontendController === undefined)
          domainClass.generateFrontendController = false
        if (domainClass.useLombok === undefined) domainClass.useLombok = false
        const generateRestController = `&domainClassDescriptions%5B${index}%5D.generateRestController=${domainClass.generateRestController}`
        const generateFrontendController = `&domainClassDescriptions%5B${index}%5D.generateFrontendController=${domainClass.generateFrontendController}`
        const useLombok = `&domainClassDescriptions%5B${index}%5D.useLombok=${domainClass.useLombok}`
        return `domainClassDescriptions%5B${index}%5D.className=${domainClass.className}&${fields}&${generateRestController}${generateFrontendController}${useLombok}`
      })
      .join('&')

    // add associations, the API can't handle unfinished ones
    const classNames = get(values, 'domainClassDescriptions', []).map(
      ({ className }) => className
    )
    const associationDescriptions = get(values, 'associationDescriptions', [])
      .filter(
        ({ firstClassName, assotiationType, secondClassName }) =>
          firstClassName &&
          secondClassName &&
          assotiationType &&
          classNames.includes(firstClassName) &&
          classNames.includes(secondClassName)
      )
      .map((association, index) => {
        return `associationDescriptions%5B${index}%5D.firstClassName=${association.firstClassName}&associationDescriptions%5B${index}%5D.assotiationType=${association.assotiationType}&associationDescriptions%5B${index}%5D.secondClassName=${association.secondClassName}`
      })
      .join('&')

    // In the body, because addresses over 8 KB are refused. About ten entities
    // are enough for that.
    fetch(`${process.env.REACT_APP_API_URL}/starter.zip`, {
      method: 'POST',
      body: new URLSearchParams(
        `${params}${paramsDependencies}&${domainClassDescriptions}&${associationDescriptions}`
      ),
    }).then(
      async response => {
        if (response.status === 200) {
          resolve(response.blob())
          return
        }
        // Not every error comes with a message, or as JSON.
        const error = await response.json().catch(() => null)
        reject(
          get(error, 'message') ||
            'The server could not generate this project. Check that every entity has a name and an id.'
        )
      },
      () => {
        reject()
      }
    )
  })
}
