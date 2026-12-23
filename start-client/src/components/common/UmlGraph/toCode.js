import { hasArrow } from './kinds'
import { classBox, fieldParts, tableBox } from './shapes'

const findArrow = kind => {
  if (hasArrow(kind, 0)) return '<--'
  return hasArrow(kind, 1) ? '-->' : '--'
}

// Names that a language can't read, or that occur twice, become a label.
const findIds = (nodes, readable, prefix) =>
  nodes.map(({ name }, i) =>
    readable.test(name) && nodes.findIndex(other => other.name === name) === i
      ? name
      : `${prefix}${i + 1}`
  )
const findClassIds = classes => findIds(classes, /^[A-Z]\w*$/, 'entity')
const findTableIds = tables => findIds(tables, /^[a-z]\w*$/, 'table')

const quote = text => `"${text.replace(/"/g, "'")}"`

const writeLinks = (links, ids) =>
  links.map(
    ({ from, to, kind }) =>
      `${ids[from]} "${kind[0]}" ${findArrow(kind)} "${kind[1]}" ${ids[to]}`
  )

const toMermaid = ({ classes, links, plan }) => {
  const ids = findClassIds(classes)
  return [
    'classDiagram',
    `direction ${plan.vertical ? 'TB' : 'LR'}`,
    ...classes.flatMap(({ name, fields }, i) => {
      const title = ids[i] === name ? name : `${ids[i]}[${quote(name)}]`
      return fields.length > 0
        ? [
            `class ${title} {`,
            ...fields.map(([field, type]) => `  -${type} ${field}`),
            '}',
          ]
        : [`class ${title}`]
    }),
    ...writeLinks(links, ids),
    '',
  ].join('\n')
}

// The signs at the start and at the end of a line, in both languages.
const signs = {
  one: ['||', '||'],
  maybe: ['|o', 'o|'],
  many: ['}o', 'o{'],
}

const writeTableLinks = ({ links }, ids, end = '') =>
  links.map(
    ({ from, to, ends }) =>
      `${ids[from]} ${signs[ends[0]][0]}--${signs[ends[1]][1]} ${ids[to]}${end}`
  )

const toMermaidTables = ({ tables, links }) => {
  const ids = findTableIds(tables)
  return [
    'erDiagram',
    ...tables.flatMap(({ name, columns }, i) => [
      `${ids[i] === name ? name : `${ids[i]}[${quote(name)}]`} {`,
      ...columns.map(
        ({ name: column, type, key }) =>
          `  ${type || 'unknown'} ${column.replace(/\W/g, '_')} ${key}`
      ),
      '}',
    ]),
    ...writeTableLinks({ links }, ids, ' : ""'),
    '',
  ]
    .map(line => line.trimEnd())
    .join('\n')
}

const toPlantUmlTables = ({ tables, links, plan }) => {
  const ids = findTableIds(tables)
  return [
    '@startuml',
    ...(plan.vertical ? [] : ['left to right direction']),
    'hide circle',
    'hide empty members',
    ...tables.flatMap(({ name, columns }, i) => [
      `entity ${ids[i] === name ? name : `${quote(name)} as ${ids[i]}`} {`,
      ...columns.map(({ name: column, type, key }) =>
        [`  ${column}`, type && `: ${type}`, key && `<<${key}>>`]
          .filter(Boolean)
          .join(' ')
      ),
      '}',
    ]),
    ...writeTableLinks({ links }, ids),
    '@enduml',
    '',
  ].join('\n')
}

const toPlantUml = ({ classes, links, plan }) => {
  const ids = findClassIds(classes)
  return [
    '@startuml',
    ...(plan.vertical ? [] : ['left to right direction']),
    'hide circle',
    'hide empty members',
    ...classes.flatMap(({ name, fields }, i) => [
      `class ${ids[i] === name ? name : `${quote(name)} as ${ids[i]}`} {`,
      ...fields.map(field => `  ${fieldParts(field).join('')}`),
      '}',
    ]),
    ...writeLinks(links, ids),
    '@enduml',
    '',
  ].join('\n')
}

const escape = text =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const cell = (attributes, geometry, content = '') =>
  `<mxCell ${Object.entries(attributes)
    .map(([key, value]) => `${key}="${escape(String(value))}"`)
    .join(' ')}><mxGeometry ${Object.entries(geometry)
    .map(([key, value]) => `${key}="${value}"`)
    .join(' ')} as="geometry">${content}</mxGeometry></mxCell>`

const font = 'fontFamily=Metropolis,Arial;fontColor=#0d2f2b'

const borders = 'strokeColor=#0d2f2b;strokeWidth=2'

// Every class is a list with its fields in it, as draw.io makes them itself.
const drawClass = ({ name, fields }, i, place) => [
  cell(
    {
      id: `box${i}`,
      value: name,
      style: `swimlane;startSize=${classBox.header};collapsible=0;fillColor=#e9f5ea;swimlaneFillColor=#7dfb99;${borders};fontStyle=1;fontSize=17;${font}`,
      vertex: 1,
      parent: 1,
    },
    place
  ),
  ...fields.map((field, row) =>
    cell(
      {
        id: `box${i}row${row}`,
        value: fieldParts(field).join(''),
        style: `text;align=left;verticalAlign=middle;spacingLeft=${
          classBox.side - 4
        };fontSize=15;${font}`,
        vertex: 1,
        parent: `box${i}`,
      },
      {
        y: classBox.header + classBox.padding + row * classBox.row,
        width: place.width,
        height: classBox.row,
      }
    )
  ),
]

// Every table is one of the tables of draw.io, with a cell for the key, the
// name and the type.
const drawTable = ({ name, columns }, i, place) => {
  const { header, row: height, key: keyWidth, side } = tableBox
  const rest = place.width - keyWidth
  return [
    cell(
      {
        id: `box${i}`,
        value: name,
        style: `shape=table;startSize=${header};container=1;collapsible=0;childLayout=tableLayout;fixedRows=1;rowLines=0;columnLines=0;align=left;spacingLeft=${
          side - 2
        };fillColor=#7dfb99;swimlaneFillColor=#e9f5ea;${borders};fontStyle=1;fontSize=17;${font}`,
        vertex: 1,
        parent: 1,
      },
      place
    ),
    ...columns.flatMap((column, row) => {
      const id = `box${i}row${row}`
      const parts = [
        [column.key, 0, keyWidth, 'fillColor=#cbe4d1;fontStyle=1;fontSize=13'],
        [
          column.name,
          keyWidth,
          rest / 2,
          `fillColor=none;align=left;spacingLeft=${side - 2};fontSize=15`,
        ],
        [
          column.type,
          keyWidth + rest / 2,
          rest / 2,
          `fillColor=none;align=right;spacingRight=${side - 2};fontSize=15`,
        ],
      ]
      return [
        cell(
          {
            id,
            style:
              'shape=tableRow;horizontal=0;startSize=0;swimlaneHead=0;swimlaneBody=0;fillColor=none;collapsible=0;dropTarget=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;strokeColor=none',
            vertex: 1,
            parent: `box${i}`,
          },
          { y: header + row * height, width: place.width, height }
        ),
        ...parts.map(([value, x, width, style], part) =>
          cell(
            {
              id: `${id}part${part}`,
              value,
              style: `shape=partialRectangle;connectable=0;strokeColor=none;${style};${font}`,
              vertex: 1,
              parent: id,
            },
            { x, width, height }
          )
        ),
      ]
    }),
  ]
}

const drawCounts = ({ kind }, i, { ends }) =>
  ends.map(({ point, count: { x, y, textAnchor } }, end) => {
    const middle = textAnchor === 'start' ? 5 : -5
    return cell(
      {
        id: `link${i}end${end}`,
        value: kind[end],
        style: `edgeLabel;labelBackgroundColor=none;align=center;verticalAlign=middle;fontSize=17;fontStyle=1;fontFamily=Metropolis,Arial`,
        vertex: 1,
        connectable: 0,
        parent: `link${i}`,
      },
      { x: end === 0 ? -1 : 1, relative: 1 },
      `<mxPoint x="${x + middle - point.x}" y="${
        y - 6 - point.y
      }" as="offset"/>`
    )
  })

const drawioSigns = {
  one: 'ERmandOne',
  maybe: 'ERzeroToOne',
  many: 'ERzeroToMany',
}

const findSign = ({ kind, ends }, end) => {
  if (ends) return drawioSigns[ends[end]]
  return hasArrow(kind, end) ? 'block' : 'none'
}

const toDrawio = ({ classes, tables, links, plan }) => {
  const shapes = classes
    ? classes.flatMap((item, i) => drawClass(item, i, plan.boxes[i]))
    : tables.flatMap((item, i) => drawTable(item, i, plan.boxes[i]))

  const lines = links.flatMap((link, i) => {
    const { from, to } = link
    const { points, ends } = plan.lines[i]
    // Where it touches the box, as a part of its width and height.
    const [exit, entry] = [from, to].map((node, end) => {
      const { x, y, width, height } = plan.boxes[node]
      const { point } = ends[end]
      return [(point.x - x) / width, (point.y - y) / height]
    })
    return [
      cell(
        {
          id: `link${i}`,
          style: `curved=${from === to ? 0 : 1};strokeWidth=2;exitX=${
            exit[0]
          };exitY=${exit[1]};exitPerimeter=0;entryX=${entry[0]};entryY=${
            entry[1]
          };entryPerimeter=0;startArrow=${findSign(
            link,
            0
          )};endArrow=${findSign(link, 1)}${
            tables ? ';startSize=12;endSize=12;startFill=0;endFill=0' : ''
          }`,
          edge: 1,
          parent: 1,
          source: `box${from}`,
          target: `box${to}`,
        },
        { relative: 1 },
        `<Array as="points">${points
          .slice(1, -1)
          .map(({ x, y }) => `<mxPoint x="${x}" y="${y}"/>`)
          .join('')}</Array>`
      ),
      ...(classes ? drawCounts(link, i, plan.lines[i]) : []),
    ]
  })

  return `<mxfile><diagram name="Diagram"><mxGraphModel grid="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    ...shapes,
    ...lines,
  ].join('')}</root></mxGraphModel></diagram></mxfile>\n`
}

const classWriters = { drawio: toDrawio, mmd: toMermaid, puml: toPlantUml }
const tableWriters = {
  drawio: toDrawio,
  mmd: toMermaidTables,
  puml: toPlantUmlTables,
}

// Writes the diagram for another program: 'drawio', 'mmd' or 'puml'. It has
// either classes or tables.
export default function toCode(format, diagram) {
  const writers = diagram.tables ? tableWriters : classWriters
  return writers[format](diagram)
}
