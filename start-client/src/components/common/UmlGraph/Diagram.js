import React, {
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import get from 'lodash/get'

import Control from '../builder/Control'
import ExportMenu from './ExportMenu'
import colors from './colors'
import kinds from './kinds'
import layout from './layout'
import toTables from './tables'
import { AppContext } from '../../reducer/App'
import { ClassBox, ClassEnd } from './ClassShapes'
import { InitializrContext } from '../../reducer/Initializr'
import { Radio } from '../form'
import { TableBox, TableEnd } from './TableShapes'
import { signLength } from './signs'
import { sizeOfClass, sizeOfTable } from './shapes'

const types = {
  uml: {
    name: 'UML class diagram',
    note: 'classes',
    sizeOf: sizeOfClass,
    stub: 0,
    Box: ClassBox,
    End: ClassEnd,
  },
  er: {
    name: 'ER diagram',
    note: 'tables',
    sizeOf: sizeOfTable,
    stub: signLength,
    Box: TableBox,
    End: TableEnd,
  },
}
const choices = Object.entries(types).map(([key, { note }]) => ({
  key,
  text: `${key.toUpperCase()} (${note})`,
}))
const storageKey = 'diagramType'

const font = 'Metropolis, Arial, sans-serif'
const nameFont = `600 17px ${font}`
const fieldFont = `400 15px ${font}`

// Smaller than this is hard to read, so wider diagrams scroll instead.
const smallest = 0.65

const context = document.createElement('canvas').getContext('2d')
const measure = (text, isName) => {
  context.font = isName ? nameFont : fieldFont
  return context.measureText(text).width
}

function useRoom(ref) {
  const [room, setRoom] = useState(0)
  useLayoutEffect(() => {
    const update = () => {
      // While the page is hidden there is no width to go by.
      const width = Math.floor(ref.current.clientWidth)
      if (width > 0) setRoom(width)
    }
    const observer = new ResizeObserver(update)
    observer.observe(ref.current)
    update()
    return () => observer.disconnect()
  }, [ref])
  return room
}

// The boxes are as wide as their text, so the font has to be there first.
function useFonts() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let active = true
    Promise.all([document.fonts.load(nameFont), document.fonts.load(fieldFont)])
      .catch(() => {})
      .then(() => active && setReady(true))
    return () => {
      active = false
    }
  }, [])
  return ready
}

const words = { 1: 'one', '*': 'many', maybe: 'one' }
const describe = ({ kind, ends }) =>
  (kind || ends).map(end => words[end] || end).join(' to ')

export default function Diagram() {
  const { values } = useContext(InitializrContext)
  const { theme } = useContext(AppContext)
  const frame = useRef(null)
  const svg = useRef(null)
  const room = useRoom(frame)
  const fontsReady = useFonts()
  const [focus, setFocus] = useState(null)
  const [type, setType] = useState(() =>
    localStorage.getItem(storageKey) === 'er' ? 'er' : 'uml'
  )
  const { name: typeName, sizeOf, stub, Box, End } = types[type]

  const entities = get(values, 'domainClassDescriptions')
  const associations = get(values, 'associationDescriptions')

  // The nodes are the classes, or the tables made from them.
  const { nodes, links, missing } = useMemo(() => {
    const classes = (entities || []).map(({ className, fields }) => ({
      name: className || '',
      fields: (fields || [])
        .filter(field => field.fieldName)
        .map(({ fieldName, classType }) => [
          fieldName,
          classType ? classType.split('.').pop() : '',
        ]),
    }))
    const position = name =>
      name ? classes.findIndex(item => item.name === name) : -1
    const found = (associations || [])
      .map(({ firstClassName, secondClassName, assotiationType }) => ({
        from: position(firstClassName),
        to: position(secondClassName),
        kind: kinds[assotiationType],
      }))
      .filter(({ from, to, kind }) => from >= 0 && to >= 0 && kind)
    const result = { missing: (associations || []).length - found.length }
    if (type === 'er') {
      const { tables, links: tableLinks } = toTables(classes, found)
      return { ...result, nodes: tables, links: tableLinks }
    }
    return {
      ...result,
      nodes: classes.map(({ name, fields }) => ({
        name: name || 'Unnamed',
        fields,
      })),
      links: found,
    }
  }, [entities, associations, type])

  const plan = useMemo(
    () =>
      room > 0 && fontsReady && nodes.length > 0
        ? layout(
            nodes.map(node => sizeOf(node, measure)),
            links,
            room,
            stub
          )
        : null,
    [nodes, links, room, fontsReady, sizeOf, stub]
  )

  const isDark = theme === 'dark'
  const lineColor = isDark ? colors.paper : colors.ink
  const background = isDark ? colors.ink : '#ffffff'
  // Pointing at a box keeps it, its links and its neighbours in view.
  const isLinked = ({ from, to }) =>
    focus === null || from === focus || to === focus
  const isNear = i =>
    focus === null ||
    i === focus ||
    links.some(link => isLinked(link) && (link.from === i || link.to === i))

  const label = [
    `${typeName} of ${nodes.map(({ name }) => name).join(', ')}.`,
    ...links.map(
      link =>
        `${nodes[link.from].name} to ${nodes[link.to].name}: ${describe(link)}.`
    ),
  ].join(' ')

  const choose = key => {
    localStorage.setItem(storageKey, key)
    setFocus(null)
    setType(key)
  }

  // One pixel around it for the outer half of the borders.
  const width = plan ? plan.width + 2 : 0
  const height = plan ? plan.height + 2 : 0
  const scale = plan ? Math.max(Math.min(1, room / width), smallest) : 1

  return (
    <Control
      text='Diagram'
      action={
        plan && (
          <div className='diagram-actions'>
            <span id='diagram-type' hidden>
              Type of diagram
            </span>
            <Radio
              labelledBy='diagram-type'
              options={choices}
              selected={type}
              onChange={choose}
            />
            <ExportMenu
              diagram={{
                [type === 'er' ? 'tables' : 'classes']: nodes,
                links,
                plan,
              }}
              svg={svg}
              background={background}
              name={`${get(values, 'meta.artifact') || 'project'}-${type}`}
            />
          </div>
        )
      }
    >
      <div className='diagram' ref={frame}>
        {plan && (
          <svg
            // Unfolds again when the type changes.
            key={type}
            ref={svg}
            role='img'
            aria-label={label}
            xmlns='http://www.w3.org/2000/svg'
            viewBox={`-1 -1 ${width} ${height}`}
            width={width * scale}
            height={height * scale}
            fontFamily={font}
          >
            {links.map((link, i) => (
              <g
                // eslint-disable-next-line react/no-array-index-key
                key={i}
                className='diagram-link'
                opacity={isLinked(link) ? 1 : 0.2}
              >
                <path
                  d={plan.lines[i].path}
                  pathLength='1'
                  fill='none'
                  stroke={lineColor}
                  strokeWidth='2'
                />
                <g className='diagram-ends' fill={lineColor}>
                  {plan.lines[i].ends.map((place, end) => (
                    <End
                      // eslint-disable-next-line react/no-array-index-key
                      key={end}
                      link={link}
                      end={end}
                      place={place}
                      color={lineColor}
                      background={background}
                    />
                  ))}
                </g>
              </g>
            ))}
            {nodes.map((node, i) => {
              const { x, y, width: boxWidth, height: boxHeight } = plan.boxes[i]
              return (
                <g
                  // eslint-disable-next-line react/no-array-index-key
                  key={i}
                  transform={`translate(${x} ${y})`}
                  opacity={isNear(i) ? 1 : 0.2}
                  onMouseEnter={() => setFocus(i)}
                  onMouseLeave={() => setFocus(null)}
                >
                  <g className='diagram-box' fill={colors.ink}>
                    <Box node={node} width={boxWidth} height={boxHeight} />
                  </g>
                </g>
              )
            })}
          </svg>
        )}
        {nodes.length === 0 && (
          <p className='page-note'>Add an entity to see your diagram.</p>
        )}
      </div>
      {nodes.length > 0 && missing > 0 && (
        <p className='page-note diagram-note'>
          {missing === 1
            ? 'One relationship is not shown. Choose both entities and a type for it.'
            : `${missing} relationships are not shown. Choose both entities and a type for each.`}
        </p>
      )}
    </Control>
  )
}
