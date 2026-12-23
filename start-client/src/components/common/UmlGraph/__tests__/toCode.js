import layout from '../layout'
import toCode from '../toCode'
import { sizeOfClass, sizeOfTable } from '../shapes'

const measure = text => text.length * 8
const plan = (nodes, links, sizeOf) =>
  layout(
    nodes.map(node => sizeOf(node, measure)),
    links,
    1000
  )

describe('toCode for classes', () => {
  const classes = [
    { name: 'Author', fields: [['name', 'String']] },
    { name: 'Book', fields: [] },
    { name: 'Book', fields: [] },
    { name: 'my "best" <shelf>', fields: [] },
  ]
  const links = [
    { from: 0, to: 1, kind: ['1', '*'] },
    { from: 1, to: 0, kind: ['*', '1'] },
    { from: 0, to: 3, kind: ['*', '*'] },
  ]
  const diagram = { classes, links, plan: plan(classes, links, sizeOfClass) }

  it('should write Mermaid', () => {
    expect(toCode('mmd', diagram)).toBe(`classDiagram
direction LR
class Author {
  -String name
}
class Book
class entity3["Book"]
class entity4["my 'best' <shelf>"]
Author "1" --> "*" Book
Book "*" <-- "1" Author
Author "*" -- "*" entity4
`)
  })

  it('should write PlantUML', () => {
    const code = toCode('puml', diagram)
    expect(code).toContain('class Author {\n  - name: String\n}')
    expect(code).toContain('class "Book" as entity3 {')
    expect(code).toContain('Author "1" --> "*" Book')
  })

  it('should write draw.io files', () => {
    const code = toCode('drawio', diagram)
    expect(code.match(/ edge="1"/g)).toHaveLength(3)
    expect(code).toContain('value="my &quot;best&quot; &lt;shelf&gt;"')
  })
})

describe('toCode for tables', () => {
  const tables = [
    {
      name: 'authors',
      columns: [
        { name: 'id', type: 'bigint', key: 'PK' },
        { name: 'name', type: 'varchar', key: '' },
      ],
    },
    {
      name: 'books',
      columns: [{ name: 'author_id', type: 'bigint', key: 'FK' }],
    },
    { name: 'Unnamed', columns: [] },
  ]
  const links = [
    { from: 0, to: 1, ends: ['maybe', 'many'] },
    { from: 1, to: 2, ends: ['many', 'one'] },
  ]
  const diagram = { tables, links, plan: plan(tables, links, sizeOfTable) }

  it('should write Mermaid', () => {
    expect(toCode('mmd', diagram)).toBe(`erDiagram
authors {
  bigint id PK
  varchar name
}
books {
  bigint author_id FK
}
table3["Unnamed"] {
}
authors |o--o{ books : ""
books }o--|| table3 : ""
`)
  })

  it('should write PlantUML', () => {
    const code = toCode('puml', diagram)
    expect(code).toContain(
      'entity authors {\n  id : bigint <<PK>>\n  name : varchar\n}'
    )
    expect(code).toContain('entity "Unnamed" as table3 {')
    expect(code).toContain('authors |o--o{ books')
  })

  it('should write draw.io files', () => {
    const code = toCode('drawio', diagram)
    expect(code.match(/shape=tableRow/g)).toHaveLength(3)
    expect(code).toContain('startArrow=ERzeroToOne;endArrow=ERzeroToMany')
  })
})
