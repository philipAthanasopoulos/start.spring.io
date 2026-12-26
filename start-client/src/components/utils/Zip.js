import escapeRegExp from 'lodash/escapeRegExp'
import get from 'lodash/get'
import sortBy from 'lodash/sortBy'

const FILE_EXTENSION = {
  js: 'javascript',
  jsx: 'jsx',
  vue: 'markup',
  css: 'css',
  json: 'json',
  md: 'markdown',
  kt: 'kotlin',
  kts: 'kotlin',
  gradle: 'groovy',
  gitignore: 'git',
  gitattributes: 'git',
  java: 'java',
  xml: 'xml',
  properties: 'properties',
  groovy: 'groovy',
  yaml: 'yaml',
  yml: 'yaml',
  html: 'xml',
  tf: 'hcl',
  tfvars: 'hcl',
  graphqls: 'graphql',
}

export const getLanguage = file => {
  if (!file.includes(`.`)) {
    return null
  }
  const extension = file.split(`.`).pop()
  return get(FILE_EXTENSION, extension, null)
}

export const createTree = async (files, path, fileName, zip) => {
  const loads = []
  const read = (itemPath, name) => {
    const file = files[itemPath]
    if (file.dir) {
      const children = []
      zip.folder(itemPath).forEach((relativePath, child) => {
        const { length } = relativePath.split('/')
        if (length === 1 || (child.dir && length === 2)) {
          children.push(read(itemPath + relativePath, relativePath))
        }
      })
      return {
        type: 'folder',
        filename: name.slice(0, -1),
        path: `/${itemPath}`,
        // Folders first
        children: sortBy(children, [({ type }) => type === 'file', 'path']),
      }
    }
    const item = {
      type: 'file',
      filename: name,
      path: `/${itemPath}`,
      language: getLanguage(name),
    }
    if (item.language) {
      loads.push(
        file.async('string').then(content => {
          item.content = content
        })
      )
    }
    return item
  }
  const tree = read(path, fileName)
  await Promise.all(loads)
  const selected = tree.children.find(({ filename }) =>
    ['pom.xml', 'build.gradle', 'build.gradle.kts'].includes(filename)
  )
  return { tree, selected: selected || null }
}

export const listFiles = item =>
  item.type === 'folder' ? item.children.flatMap(listFiles) : [item]

// A folder with nothing but another folder in it shares a line with that one.
export const joinFolders = items =>
  items.map(item => {
    if (item.type !== 'folder') return item
    const children = joinFolders(item.children)
    const [only] = children
    return children.length === 1 && only.type === 'folder'
      ? { ...only, filename: `${item.filename}/${only.filename}` }
      : { ...item, children }
  })

// Finds the name of an entity at the start of the files and folders that the
// generator makes for it. DemoApplication is not one of an entity called Demo.
export const matchEntity = names =>
  names.length > 0
    ? new RegExp(
        `^(${names
          .map(escapeRegExp)
          .join(
            '|'
          )})(?=$|\\.(java|js)$|(Web|GraphQl)?Controller\\.|(Mcp)?Service\\.|Repository\\.)`,
        'i'
      )
    : /$^/

// The pages have the entity in the name of their folder.
export const isOfEntity = ({ filename, path }, pattern) => {
  const [, folder] = path.match(/\/(?:templates|pages)\/([^/]+)\/[^/]+$/) || []
  return pattern.test(filename) || (!!folder && pattern.test(folder))
}

export const findRoot = zip => {
  const root = Object.keys(zip.files).filter(filename => {
    const pathArray = filename.split('/')
    if (zip.files[filename].dir && pathArray.length === 2) {
      return true
    }
    return false
  })[0]
  return root.substring(0, root.length - 1)
}
