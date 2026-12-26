import get from 'lodash/get'

import MockClient from '../../../../dev/api.mock.json'
import {
  getDefaultValues,
  getLists,
  getProject,
  getShareUrl,
  parseParams,
} from '../ApiUtils'

/**
 * Function getDefaultValues
 */
describe('getDefaultValues', () => {
  it('parse correctly', () => {
    const json = { ...MockClient }
    const defaultValues = getDefaultValues(json)
    expect(get(defaultValues, 'project')).toBe(get(MockClient, 'type.default'))
    expect(get(defaultValues, 'boot')).toBe(
      get(MockClient, 'bootVersion.default')
    )
    expect(get(defaultValues, 'language')).toBe(
      get(MockClient, 'language.default')
    )
    expect(get(defaultValues, 'meta.name')).toBe(
      get(MockClient, 'name.default')
    )
    expect(get(defaultValues, 'meta.group')).toBe(
      get(MockClient, 'groupId.default')
    )
    expect(get(defaultValues, 'meta.artifact')).toBe(
      get(MockClient, 'artifactId.default')
    )
    expect(get(defaultValues, 'meta.description')).toBe(
      get(MockClient, 'description.default')
    )
    expect(get(defaultValues, 'meta.packaging')).toBe(
      get(MockClient, 'packaging.default')
    )
    expect(get(defaultValues, 'meta.packageName')).toBe(
      get(MockClient, 'packageName.default')
    )
    expect(get(defaultValues, 'meta.java')).toBe(
      get(MockClient, 'javaVersion.default')
    )
  })
})

/**
 * Function getListValues
 */
describe('getListValues', () => {
  it('parse correctly the list of projects', () => {
    const json = { ...MockClient }
    const listsValues = getLists(json)
    const listProjects = get(listsValues, 'project')
    const mockProjects = get(MockClient, 'type.values').filter(
      project => project.action === '/starter.zip'
    )
    expect(listProjects.length).toBe(mockProjects.length)
    for (let i = 0; i < mockProjects.length; i += 1) {
      expect(listProjects[i].key).toBe(mockProjects[i].id)
      expect(listProjects[i].text).toBe(mockProjects[i].name)
    }
  })

  it('parse correctly the list of languages', () => {
    const json = { ...MockClient }
    const listsValues = getLists(json)
    const listLanguages = get(listsValues, 'language')
    const mockLanguages = get(MockClient, 'language.values')
    expect(listLanguages.length).toBe(mockLanguages.length)
    for (let i = 0; i < mockLanguages.length; i += 1) {
      expect(listLanguages[i].key).toBe(mockLanguages[i].id)
      expect(listLanguages[i].text).toBe(mockLanguages[i].name)
    }
  })

  it('parse correctly the list of boot versions', () => {
    const json = { ...MockClient }
    const listsValues = getLists(json)
    const listBootVersions = get(listsValues, 'boot')
    const mockBootVersions = get(MockClient, 'bootVersion.values')
    expect(listBootVersions.length).toBe(mockBootVersions.length)
    for (let i = 0; i < mockBootVersions.length; i += 1) {
      expect(listBootVersions[i].key).toBe(mockBootVersions[i].id)
      expect(listBootVersions[i].text).toBe(mockBootVersions[i].name)
    }
  })

  it('parse correctly the list of java versions', () => {
    const json = { ...MockClient }
    const listsValues = getLists(json)
    const listJavaVersions = get(listsValues, 'meta.java')
    const mockJavaVersions = get(MockClient, 'javaVersion.values')
    expect(listJavaVersions.length).toBe(mockJavaVersions.length)
    for (let i = 0; i < mockJavaVersions.length; i += 1) {
      expect(listJavaVersions[i].key).toBe(mockJavaVersions[i].id)
      expect(listJavaVersions[i].text).toBe(mockJavaVersions[i].name)
    }
  })

  it('parse correctly the list of packagings', () => {
    const json = { ...MockClient }
    const listsValues = getLists(json)
    const listPackagings = get(listsValues, 'meta.packaging')
    const mockPackagings = get(MockClient, 'packaging.values')
    expect(listPackagings.length).toBe(mockPackagings.length)
    for (let i = 0; i < mockPackagings.length; i += 1) {
      expect(listPackagings[i].key).toBe(mockPackagings[i].id)
      expect(listPackagings[i].text).toBe(mockPackagings[i].name)
    }
  })

  it('parse correctly the list of dependencies', () => {
    const json = { ...MockClient }
    const listsValues = getLists(json)
    const listDependencies = get(listsValues, 'dependencies')
    const mockDependencies = get(MockClient, 'dependencies.values').reduce(
      (p, c) => {
        p.push(...get(c, 'values'))
        return p
      },
      []
    )
    expect(listDependencies.length).toBe(mockDependencies.length)
    for (let i = 0; i < mockDependencies.length; i += 1) {
      expect(listDependencies[i].id).toBe(mockDependencies[i].id)
      expect(listDependencies[i].name).toBe(mockDependencies[i].name)
      expect(listDependencies[i].description).toBe(
        mockDependencies[i].description
      )
    }
  })
})

/**
 * Function parseParams
 */
describe('parseParams', () => {
  it('return parameters, no warning and no error', () => {
    const json = { ...MockClient }
    const defaultValues = getDefaultValues(json)
    const listsValues = getLists(json)

    const result = parseParams(
      defaultValues,
      {
        type: 'gradle-project',
        language: 'kotlin',
        platformVersion: get(defaultValues, 'boot'),
        packaging: 'war',
        jvmVersion: '11',
        groupId: 'com.example2',
        artifactId: 'demo2',
        name: 'demo2',
        description: 'Demo project for Spring Boot2',
        packageName: 'com.example2.demo2',
        dependencies: ' devtools , lombok ',
      },
      listsValues
    )
    expect(Object.keys(result.warnings).length).toBe(0)
    expect(Object.keys(result.errors).length).toBe(0)

    expect(get(result, 'values.project')).toBe('gradle-project')
    expect(get(result, 'values.language')).toBe('kotlin')
    expect(get(result, 'values.boot')).toBe(get(defaultValues, 'boot'))
    expect(get(result, 'values.meta.packaging')).toBe('war')
    expect(get(result, 'values.meta.java')).toBe('11')
    expect(get(result, 'values.meta.group')).toBe('com.example2')
    expect(get(result, 'values.meta.artifact')).toBe('demo2')
    expect(get(result, 'values.meta.name')).toBe('demo2')
    expect(get(result, 'values.meta.description')).toBe(
      'Demo project for Spring Boot2'
    )
    expect(get(result, 'values.meta.packageName')).toBe('com.example2.demo2')
    expect(get(result, 'values.dependencies').length).toBe(2)
  })

  it('return parameters, warnings and no error', () => {
    const json = { ...MockClient }
    const defaultValues = getDefaultValues(json)
    const listsValues = getLists(json)

    const result = parseParams(
      defaultValues,
      {
        type: 'ant-project',
        language: 'php',
        platformVersion: get(defaultValues, 'boot'),
        packaging: 'tar',
        jvmVersion: '1',
        groupId: 'com.example',
        artifactId: 'demo',
        name: 'demo',
        description: 'Demo project for Spring Boot',
        packageName: 'com.example.demo',
        dependencies: 'a,devtools,b,lombok',
      },
      listsValues
    )
    expect(get(result, 'warnings.project.value')).toBe('ant-project')
    expect(get(result, 'warnings.language.value')).toBe('php')
    expect(get(result, 'warnings.meta.packaging.value')).toBe('tar')
    expect(get(result, 'warnings.meta.java.value')).toBe('1')

    expect(get(result, 'values.meta.group')).toBe('com.example')
    expect(get(result, 'values.meta.artifact')).toBe('demo')
    expect(get(result, 'values.meta.name')).toBe('demo')
    expect(get(result, 'values.meta.description')).toBe(
      'Demo project for Spring Boot'
    )

    expect(get(result, 'values.dependencies').length).toBe(2)
    expect(get(result, 'warnings.dependencies.value')).toBe('a, b')

    expect(get(result, 'values.project')).toBe('maven-project')
    expect(get(result, 'values.language')).toBe('java')
    expect(get(result, 'values.boot')).toBe(get(defaultValues, 'boot'))
    expect(get(result, 'values.meta.packaging')).toBe('jar')
    expect(get(result, 'values.meta.java')).toBe('1.8')
  })

  it('return parameters, no warning and error', () => {
    const json = { ...MockClient }
    const defaultValues = getDefaultValues(json)
    const listsValues = getLists(json)

    const result = parseParams(
      defaultValues,
      {
        type: 'gradle-project',
        language: 'kotlin',
        platformVersion: '1.1.1',
        packaging: 'war',
        jvmVersion: '11',
        groupId: 'com.example2',
        artifactId: 'demo2',
        name: 'demo2',
        description: 'Demo project for Spring Boot2',
        packageName: 'com.example2.demo2',
        dependencies: ' devtools , lombok ',
      },
      listsValues
    )
    expect(Object.keys(result.warnings).length).toBe(0)
    expect(Object.keys(result.errors).length).toBe(1)

    expect(get(result, 'values.project')).toBe('gradle-project')
    expect(get(result, 'values.language')).toBe('kotlin')
    expect(get(result, 'values.boot')).toBe(get(defaultValues, 'boot'))
    expect(get(result, 'values.meta.packaging')).toBe('war')
    expect(get(result, 'values.meta.java')).toBe('11')
    expect(get(result, 'values.meta.group')).toBe('com.example2')
    expect(get(result, 'values.meta.artifact')).toBe('demo2')
    expect(get(result, 'values.meta.name')).toBe('demo2')
    expect(get(result, 'values.meta.description')).toBe(
      'Demo project for Spring Boot2'
    )
    expect(get(result, 'values.meta.packageName')).toBe('com.example2.demo2')
    expect(get(result, 'values.dependencies').length).toBe(2)
    expect(get(result, 'errors.boot.value')).toBe('1.1.1')
  })

  it('return parameters, warnings and error', () => {
    const json = { ...MockClient }
    const defaultValues = getDefaultValues(json)
    const listsValues = getLists(json)

    const result = parseParams(
      defaultValues,
      {
        type: 'ant-project',
        language: 'php',
        platformVersion: '1.1.1',
        packaging: 'tar',
        jvmVersion: '1',
        groupId: 'com.example',
        artifactId: 'demo',
        name: 'demo',
        description: 'Demo project for Spring Boot',
        packageName: 'com.example.demo',
        dependencies: 'a,devtools,b,lombok',
      },
      listsValues
    )
    expect(get(result, 'warnings.project.value')).toBe('ant-project')
    expect(get(result, 'warnings.language.value')).toBe('php')
    expect(get(result, 'warnings.meta.packaging.value')).toBe('tar')
    expect(get(result, 'warnings.meta.java.value')).toBe('1')

    expect(get(result, 'errors.boot.value')).toBe('1.1.1')

    expect(get(result, 'values.meta.group')).toBe('com.example')
    expect(get(result, 'values.meta.artifact')).toBe('demo')
    expect(get(result, 'values.meta.name')).toBe('demo')
    expect(get(result, 'values.meta.description')).toBe(
      'Demo project for Spring Boot'
    )

    expect(get(result, 'values.dependencies').length).toBe(2)
    expect(get(result, 'warnings.dependencies.value')).toBe('a, b')

    expect(get(result, 'values.project')).toBe('maven-project')
    expect(get(result, 'values.language')).toBe('java')
    expect(get(result, 'values.boot')).toBe(get(defaultValues, 'boot'))
    expect(get(result, 'values.meta.packaging')).toBe('jar')
    expect(get(result, 'values.meta.java')).toBe('1.8')
  })
})

/**
 * Function getShareUrl
 */
describe('getShareUrl', () => {
  it('return the base URL with custom values', () => {
    const result = getShareUrl({
      project: 'foo1',
      language: 'foo2',
      boot: 'foo3',
      meta: {
        packaging: 'foo4',
        java: 'foo5',
        group: 'foo6',
        artifact: 'foo7',
        name: 'foo8',
        description: 'foo9',
        packageName: 'foo10',
      },
      dependencies: ['foo11', 'foo12'],
    })
    expect(result).toBe(
      'type=foo1&language=foo2&platformVersion=foo3&packaging=foo4&jvmVersion=foo5&groupId=foo6&artifactId=foo7&name=foo8&description=foo9&packageName=foo10&dependencies=foo11,foo12'
    )
  })
})

/**
 * Get Project
 */
describe('getProject', () => {
  beforeEach(() => {
    process.env.REACT_APP_API_URL = 'http://demo'
    fetch.resetMocks()
    fetch.mockResponseOnce(JSON.stringify({}))
  })
  afterEach(() => {
    delete process.env.REACT_APP_API_URL
  })

  // Every project gets these dependencies on top.
  const added = ['web', 'lombok', 'jpa']
  const getSent = () => JSON.parse(fetch.mock.calls[0][1].body)
  const expectSent = project => {
    const [url, { method, headers }] = fetch.mock.calls[0]
    expect(url).toEqual('http://demo/projects')
    expect(method).toEqual('POST')
    expect(headers).toEqual({ 'Content-Type': 'application/json' })
    expect(getSent()).toEqual({
      domainClassDescriptions: [],
      associationDescriptions: [],
      transactional: false,
      locking: 'NONE',
      idStrategy: 'AUTO',
      cloud: 'NONE',
      ...project,
    })
  }
  const details = {
    type: 'foo1',
    language: 'foo2',
    bootVersion: 'foo3',
    baseDir: 'foo7',
    groupId: 'foo6',
    artifactId: 'foo7',
    name: 'foo8',
    description: 'foo9',
    packageName: 'foo10',
    packaging: 'foo4',
    javaVersion: 'foo5',
  }

  it('should call the right service with the right parameters', () => {
    const values = {
      project: 'foo1',
      language: 'foo2',
      boot: 'foo3',
      meta: {
        packaging: 'foo4',
        java: 'foo5',
        group: 'foo6',
        artifact: 'foo7',
        name: 'foo8',
        description: 'foo9',
        packageName: 'foo10',
      },
      dependencies: ['foo11', 'foo12'],
    }
    getProject(values, [{ id: 'foo11' }, { id: 'foo12' }])
    expect(fetch.mock.calls.length).toEqual(1)
    expectSent({ ...details, dependencies: ['foo11', 'foo12', ...added] })
  })

  it('should call the right service with the right parameters (clean invalid dependencies)', () => {
    const values = {
      project: 'foo1',
      language: 'foo2',
      boot: '4.2.1',
      meta: {
        packaging: 'foo4',
        java: 'foo5',
        group: 'foo6',
        artifact: 'foo7',
        name: 'foo8',
        description: 'foo9',
        packageName: 'foo10',
      },
      dependencies: ['foo11', 'foo12', 'foo13'],
    }
    getProject(values, [
      { id: 'foo11' },
      { id: 'foo12', versionRange: '[3.0.0,4.0.0)' },
    ])
    expect(fetch.mock.calls.length).toEqual(1)
    // foo12 is for another version, and foo13 is newer than the list.
    expectSent({
      ...details,
      bootVersion: '4.2.1',
      dependencies: ['foo11', 'foo13', ...added],
    })
  })

  it('should leave out what has no value, for the defaults of the API', () => {
    getProject(
      { project: 'foo1', meta: { artifact: 'foo7', description: '' } },
      []
    )
    expect(fetch.mock.calls.length).toEqual(1)
    expectSent({
      type: 'foo1',
      baseDir: 'foo7',
      artifactId: 'foo7',
      description: '',
      dependencies: added,
    })
  })

  it('should call the right service with the right parameters (no dependency)', () => {
    const values = {
      project: 'foo1',
      language: 'foo2',
      boot: 'foo3',
      meta: {
        packaging: 'foo4',
        java: 'foo5',
        group: 'foo6',
        artifact: 'foo7',
        name: 'foo8',
        description: 'foo9',
        packageName: 'foo10',
      },
    }
    getProject(values, [])
    expect(fetch.mock.calls.length).toEqual(1)
    expectSent({ ...details, dependencies: [...added] })
  })

  it('should only send transactions and locking with an SQL database', () => {
    const values = {
      dependencies: ['h2'],
      transactional: true,
      locking: 'OPTIMISTIC',
    }
    getProject(values, [])
    expect(getSent()).toMatchObject({
      transactional: true,
      locking: 'OPTIMISTIC',
    })
    fetch.resetMocks()
    fetch.mockResponseOnce(JSON.stringify({}))
    getProject({ ...values, dependencies: ['web'] }, [])
    expect(getSent()).toMatchObject({ transactional: false, locking: 'NONE' })
  })

  it('should send the layers and how the code is divided over folders', () => {
    const chosen = { architecture: 'MVC', packageStructure: 'BY_ENTITY' }
    getProject(chosen, [])
    expect(getSent()).toMatchObject(chosen)
  })

  it('should send a version that the database has', () => {
    const getVersion = values => {
      fetch.resetMocks()
      fetch.mockResponseOnce(JSON.stringify({}))
      getProject(values, [])
      return getSent().databaseVersion
    }
    const values = { databaseVersion: '16' }
    expect(getVersion({ ...values, dependencies: ['postgresql'] })).toBe('16')
    expect(getVersion({ ...values, dependencies: ['mysql'] })).toBe('9.7')
    expect(getVersion({ ...values, dependencies: ['sqlite'] })).toBeUndefined()
    expect(getVersion({ ...values, dependencies: [] })).toBeUndefined()
  })

  it('should send which entities are in MongoDB', () => {
    const domainClassDescriptions = ['Book', 'Review'].map(className => ({
      className,
      fields: [{ fieldName: 'id', classType: 'java.lang.Long' }],
      database: className === 'Review' ? 'MONGODB' : undefined,
    }))
    const send = values => {
      fetch.resetMocks()
      fetch.mockResponseOnce(JSON.stringify({}))
      getProject({ domainClassDescriptions, ...values }, [])
      const sent = getSent()
      return {
        ...sent,
        databases: sent.domainClassDescriptions.map(({ database }) => database),
      }
    }
    const alone = send({
      dependencies: ['data-mongodb'],
      mongodbVersion: '8.0',
      locking: 'OPTIMISTIC',
      transactional: true,
    })
    expect(alone).toMatchObject({
      databases: ['MONGODB', 'MONGODB'],
      mongodbVersion: '8.0',
      locking: 'OPTIMISTIC',
      transactional: false,
    })
    expect(alone.dependencies).not.toContain('jpa')
    const both = send({ dependencies: ['h2', 'data-mongodb'] })
    expect(both).toMatchObject({
      databases: [undefined, 'MONGODB'],
      mongodbVersion: '9.0',
    })
    expect(both.dependencies).toContain('jpa')
    // What was chosen before is kept, but not used.
    const without = send({ dependencies: ['h2'], mongodbVersion: '8.0' })
    expect(without.databases).toEqual([undefined, undefined])
    expect(without.mongodbVersion).toBeUndefined()
    expect(
      send({ dependencies: ['data-mongodb'], locking: 'PESSIMISTIC' }).locking
    ).toBe('NONE')
  })

  it('should send the fields of the DTOs', () => {
    const book = {
      className: 'Book',
      fields: [
        { fieldName: 'id', classType: 'java.lang.Long' },
        { fieldName: 'title', classType: 'java.lang.String' },
      ],
      dtos: [{ use: 'RETURNED' }, { use: 'RECEIVED', name: 'NewBook' }],
    }
    getProject({ domainClassDescriptions: [book] }, [])
    expect(getSent().domainClassDescriptions[0].dtos).toEqual([
      { use: 'RETURNED', fields: ['id', 'title'] },
      { use: 'RECEIVED', name: 'NewBook', fields: ['title'] },
    ])
  })

  it('should send the web server', () => {
    getProject({ webServer: 'JETTY' }, [])
    expect(getSent().webServer).toBe('JETTY')
  })

  it('should only send a cloud with a database that it can set up', () => {
    getProject({ dependencies: ['mysql'], cloud: 'AWS' }, [])
    expect(getSent().cloud).toBe('AWS')
    fetch.resetMocks()
    fetch.mockResponseOnce(JSON.stringify({}))
    getProject({ dependencies: ['sqlite'], cloud: 'AWS' }, [])
    expect(getSent().cloud).toBe('NONE')
    fetch.resetMocks()
    fetch.mockResponseOnce(JSON.stringify({}))
    getProject({ dependencies: ['mysql', 'data-mongodb'], cloud: 'AWS' }, [])
    expect(getSent().cloud).toBe('NONE')
  })

  it('should leave out unfinished relationships', () => {
    const link = (firstClassName, assotiationType, secondClassName) => ({
      firstClassName,
      assotiationType,
      secondClassName,
    })
    const values = {
      domainClassDescriptions: [
        { className: 'Author', fields: [] },
        { className: 'Book', fields: [] },
      ],
      associationDescriptions: [
        link('', '', ''),
        link('Author', '', 'Book'),
        link('Author', 'ONE_TO_MANY', 'Gone'),
        link('Author', 'ONE_TO_MANY', 'Book'),
      ],
    }
    getProject(values, [])
    expect(getSent().associationDescriptions).toEqual([
      {
        firstClassName: 'Author',
        associationType: 'ONE_TO_MANY',
        secondClassName: 'Book',
      },
    ])
  })

  it('should send the pages, and what they need', () => {
    const id = { fieldName: 'id', classType: 'java.lang.Long' }
    const entity = (className, generateFrontendController) => ({
      className,
      fields: [id],
      generateFrontendController,
    })
    const send = values => {
      fetch.mockResponseOnce(JSON.stringify({}))
      getProject(
        {
          domainClassDescriptions: [entity('Book', true), entity('Log', false)],
          cssLibrary: 'BOOTSTRAP',
          palette: [],
          logo: '',
          ...values,
        },
        []
      )
      return JSON.parse(fetch.mock.calls.at(-1)[1].body)
    }
    const react = send({ frontend: 'REACT', logo: 'data:image/png;base64,AA' })
    expect(react).toMatchObject({
      frontend: 'REACT',
      cssLibrary: 'BOOTSTRAP',
      palette: ['#16324f', '#1f7a6d', '#f4f2ec'],
      logo: 'data:image/png;base64,AA',
      dependencies: added,
      domainClassDescriptions: [
        { className: 'Book', generateRestController: true },
        { className: 'Log' },
      ],
    })
    expect(react.domainClassDescriptions[1].generateRestController).toBe(
      undefined
    )
    const palette = ['#000000', '#111111', '#222222', '#333333']
    const thymeleaf = send({ frontend: 'THYMELEAF', palette })
    expect(thymeleaf).toMatchObject({
      frontend: 'THYMELEAF',
      palette,
      dependencies: ['thymeleaf', ...added],
    })
    expect(thymeleaf.logo).toBe(undefined)
    expect(thymeleaf.domainClassDescriptions[0].generateRestController).toBe(
      undefined
    )
    const none = send({
      frontend: 'VUE',
      domainClassDescriptions: [entity('Log', false)],
    })
    expect(none).toMatchObject({ dependencies: added })
    expect(Object.keys(none)).not.toContain('frontend')
  })

  it('should leave out blank entities and fields', () => {
    const id = { fieldName: 'id', classType: 'java.lang.Long' }
    const blank = { fieldName: '', classType: 'java.lang.String' }
    const values = {
      domainClassDescriptions: [
        { className: '', fields: [id, blank] },
        { className: 'Book', fields: [blank, id] },
        { className: '', fields: [id, { ...blank, fieldName: 'title' }] },
      ],
    }
    getProject(values, [])
    expect(getSent().domainClassDescriptions).toEqual([
      { className: 'Book', fields: [id] },
      // Not blank, so the API says that its name is missing.
      { className: '', fields: [id, { ...blank, fieldName: 'title' }] },
    ])
  })
})
