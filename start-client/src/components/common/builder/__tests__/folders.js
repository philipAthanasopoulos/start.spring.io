import { getLayers, getStructure } from '../folders'

const plain = items =>
  items.map(item => {
    if (typeof item === 'string') return item.replace(/[«»]/g, '')
    const name = item.name.replace(/[«»]/g, '')
    return item.items ? [name, ...plain(item.items)] : name
  })

const author = { className: 'Author', generateRestController: true }
const values = {
  architecture: 'LAYERED',
  packageStructure: 'BY_LAYER',
  domainClassDescriptions: [
    { className: '' },
    { className: 'Tag' },
    { className: 'orderItem', generateFrontendController: true },
    author,
  ],
}

describe('getLayers', () => {
  it('should have the layers, in the folders that were chosen', () => {
    expect(plain(getLayers(values))).toEqual([
      'controllers',
      'services',
      'repositories',
    ])
    expect(plain(getLayers({ ...values, architecture: 'MVC' }))).toEqual([
      'controllers',
      'repositories',
    ])
    expect(
      plain(getLayers({ ...values, packageStructure: 'BY_ENTITY' }))
    ).toEqual([
      [
        'orderitem',
        'orderItemWebController.java',
        'orderItemService.java',
        'orderItemRepository.java',
      ],
    ])
  })
})

describe('getStructure', () => {
  it('should have the classes of an entity where the project has them', () => {
    expect(plain(getStructure(values))).toEqual([
      ['controllers/web', 'orderItemWebController.java'],
      ['domain', 'orderItem.java'],
      ['repositories', 'orderItemRepository.java'],
      ['services', 'orderItemService.java'],
    ])
    expect(
      plain(
        getStructure({
          ...values,
          architecture: 'MVC',
          packageStructure: 'BY_ENTITY',
        })
      )
    ).toEqual([
      [
        'orderitem',
        'orderItem.java',
        'orderItemRepository.java',
        'orderItemWebController.java',
      ],
      'author',
    ])
  })

  it('should only have the REST controller for pages in the browser', () => {
    const [folder] = getStructure({ ...values, frontend: 'VUE' })
    expect(plain([folder])).toEqual([
      ['controllers/api', 'orderItemController.java'],
    ])
  })

  it('should have the DTOs with their names', () => {
    const domainClassDescriptions = [
      {
        ...author,
        dtos: [{ use: 'RETURNED' }, { use: 'RECEIVED', name: 'A' }],
      },
    ]
    const structure = getStructure({ ...values, domainClassDescriptions })
    expect(structure.map(({ name }) => name)).toEqual([
      'controllers/api',
      'domain',
      'dtos',
      'repositories',
      'services',
    ])
    expect(structure[2].items).toEqual(['«A».java', '«Author»Response.java'])
    expect(
      plain(
        getStructure({
          domainClassDescriptions: [{ ...author, dtos: [{ use: 'BOTH' }] }],
          packageStructure: 'BY_ENTITY',
        })
      )
    ).toEqual([
      [
        'author',
        'Author.java',
        'AuthorController.java',
        'AuthorDto.java',
        'AuthorRepository.java',
        'AuthorService.java',
      ],
    ])
  })

  it('should have an example without entities', () => {
    expect(plain(getStructure({ packageStructure: 'BY_ENTITY' }))).toEqual([
      [
        'user',
        'User.java',
        'UserController.java',
        'UserRepository.java',
        'UserService.java',
      ],
      'order',
    ])
  })
})
