import JSZip from 'jszip'
import fs from 'fs'
import get from 'lodash/get'
import path from 'path'

import {
  createTree,
  findRoot,
  getLanguage,
  isOfEntity,
  joinFolders,
  listFiles,
  matchEntity,
} from '../Zip'

/**
 * Function getLanguage
 */
describe('getLanguage', () => {
  it('should return the extention', () => {
    expect(getLanguage('index.md')).toBe('markdown')
    expect(getLanguage('index.spec.md')).toBe('markdown')
    expect(getLanguage('index.js')).toBe('javascript')
    expect(getLanguage('index.kt')).toBe('kotlin')
    expect(getLanguage('index.kts')).toBe('kotlin')
    expect(getLanguage('index.gradle')).toBe('groovy')
    expect(getLanguage('index.gitignore')).toBe('git')
    expect(getLanguage('index.gitattributes')).toBe('git')
    expect(getLanguage('index.java')).toBe('java')
    expect(getLanguage('index.xml')).toBe('xml')
    expect(getLanguage('index.properties')).toBe('properties')
    expect(getLanguage('index.groovy')).toBe('groovy')
    expect(getLanguage('index.yml')).toBe('yaml')
    expect(getLanguage('index.yaml')).toBe('yaml')
    expect(getLanguage('main.tf')).toBe('hcl')
    expect(getLanguage('terraform.tfvars')).toBe('hcl')
    expect(getLanguage('schema.graphqls')).toBe('graphql')
  })
  it('should not return the extention', () => {
    expect(getLanguage('index.php')).toBe(null)
    expect(getLanguage('index.scss')).toBe(null)
    expect(getLanguage('mvnw')).toBe(null)
    expect(getLanguage('command.cmd')).toBe(null)
  })
})

/**
 * Function getLanguage
 */
describe('createTree', () => {
  // eslint-disable-next-line
  it('should create a tree', async () => {
    const zipJs = new JSZip()
    await fs.readFile(
      path.resolve('./dev/starter.mock.zip'),
      async (err, blob) => {
        const { files } = await zipJs.loadAsync(blob).catch(() => {
          throw Error(`Could not load the ZIP project.`)
        })
        const pathZ = `${findRoot({ files })}/`
        const result = await createTree(files, pathZ, pathZ, zipJs).catch(
          () => {
            throw Error(`Could not read the ZIP project.`)
          }
        )
        expect(get(result, 'tree', null) !== null).toBe(true)
        expect(get(result, 'tree.type', null)).toBe('folder')
        expect(get(result, 'tree.filename', null)).toBe('demo')
        expect(get(result, 'tree.path', null)).toBe('/demo/')
        expect(get(result, 'tree.hidden', null)).toBe(null)
        expect(get(result, 'tree.children').length).toBe(7)
        expect(get(result, 'selected.type')).toBe('file')
        expect(get(result, 'selected.filename')).toBe('pom.xml')
        expect(get(result, 'selected.path')).toBe('/demo/pom.xml')
        expect(get(result, 'selected.language')).toBe('xml')
      }
    )
  })
})

/**
 * Function getLanguage
 */
describe('findRoot', () => {
  // eslint-disable-next-line
  it('should return the right value', async () => {
    const zipJs = new JSZip()
    await fs.readFile(
      path.resolve('./dev/starter.mock.zip'),
      async (err, blob) => {
        const { files } = await zipJs.loadAsync(blob).catch(() => {
          throw Error(`Could not load the ZIP project.`)
        })
        const pathZ = `${findRoot({ files })}/`
        expect(pathZ).toBe('demo/')
      }
    )
  })
})

describe('the files of a project', () => {
  const read = async () => {
    const zip = await new JSZip().loadAsync(
      fs.readFileSync(path.resolve('./dev/starter.mock.zip'))
    )
    return createTree(zip.files, 'demo/', 'demo/', zip)
  }

  it('should all have their text, folders first', async () => {
    const { tree, selected } = await read()
    const files = listFiles(tree)
    expect(selected.content).toContain('<project')
    expect(
      files.filter(({ language, content }) => !!language && content == null)
    ).toEqual([])
    const types = tree.children.map(({ type }) => type)
    expect(types.lastIndexOf('folder')).toBeLessThan(types.indexOf('file'))
  })

  it('should join folders that only have another folder', async () => {
    const { tree } = await read()
    const isSrc = ({ filename }) => filename === 'src'
    const src = joinFolders(tree.children).find(isSrc)
    expect(src.children.map(({ filename }) => filename)).toEqual([
      'main',
      'test/java/com/example/demo',
    ])
    expect(listFiles(src)).toHaveLength(
      listFiles(tree.children.find(isSrc)).length
    )
  })
})

describe('isOfEntity', () => {
  const isOf = (names, file) =>
    isOfEntity(
      { path: `/demo/${file}`, filename: file.split('/').pop() },
      matchEntity(names)
    )

  it('should find what the generator makes for an entity', () => {
    const names = ['Order', 'orderItem']
    ;[
      'domain/Order.java',
      'domain/orderItem.java',
      'controllers/web/OrderItemWebController.java',
      'controllers/graphql/OrderGraphQlController.java',
      'mcpServices/OrderMcpService.java',
      'orderitem/OrderItemRepository.java',
      'apollo-client/order.js',
      'src/main/resources/templates/orderitem/list.html',
      'frontend/src/pages/orderitem/OrderItemList.jsx',
      'frontend/src/pages/order/OrderForm.vue',
    ].forEach(file => expect(isOf(names, file)).toBe(true))
  })

  it('should find the whole name of a DTO', () => {
    const [match] = 'OrderDto.java'.match(matchEntity(['Order', 'OrderDto']))
    expect(match).toBe('OrderDto')
  })

  it('should leave out what is in every project', () => {
    ;[
      [['Demo'], 'DemoApplication.java'],
      [['Demo'], 'DemoApplicationTests.java'],
      [['GraphQl'], 'config/GraphQlScalars.java'],
      [['Config'], 'config/CacheRegionFactory.java'],
      [['Order'], 'domain/Customer.java'],
      [['Layout'], 'src/main/resources/templates/layout.html'],
      [['Pages'], 'frontend/src/pages/Home.jsx'],
      [['a.*'], 'domain/Author.java'],
      [[], 'domain/Author.java'],
    ].forEach(([names, file]) => expect(isOf(names, file)).toBe(false))
  })
})
