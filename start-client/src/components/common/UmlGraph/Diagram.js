import React, {
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import get from 'lodash/get'
import { BiZoomIn, BiZoomOut } from 'react-icons/bi'

import Control from '../builder/Control'
import ExportMenu from './ExportMenu'
import colors from './colors'
import kinds from './kinds'
import layout, { withoutBetween } from './layout'
import toTables from './tables'
import { findKey } from '../../utils/PrimaryKey'
import { getLocking, isInMongo, isMongoAlone } from '../builder/databases'
import { AppContext } from '../../reducer/App'
import { ClassBox, ClassEnd } from './ClassShapes'
import { InitializrContext } from '../../reducer/Initializr'
import { Radio } from '../form'
import { TableBox, TableEnd } from './TableShapes'
import { sizeOfClass, sizeOfTable } from './shapes'

const types = {
  uml: {
    name: 'UML class diagram',
    note: 'classes',
    Box: ClassBox,
    End: ClassEnd,
  },
  er: {
    name: 'ER diagram',
    note: 'tables',
    Box: TableBox,
    End: TableEnd,
  },
}
const storageKey = 'diagramType'

const font = 'Metropolis, Arial, sans-serif'
const nameFont = `600 17px ${font}`
const fieldFont = `400 15px ${font}`

// Smaller than this is hard to read, so wider diagrams are cut off instead, and
// can be dragged into view.
const smallest = 0.65

const context = document.createElement('canvas').getContext('2d')
const measure = (text, isName) => {
  context.font = isName ? nameFont : fieldFont
  return context.measureText(text).width
}

function useRoom(ref) {
  const [room, setRoom] = useState(0)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) => {
      // While the page is hidden there is no width to go by.
      const width = Math.floor(contentRect.width)
      if (width > 0) setRoom(width)
    })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [ref])
  return room
}

// Moves and zooms the drawing and the grid behind it. It sets the styles itself,
// because a render for every step of a drag would be slow.
function useCanvas(frame, svg) {
  const view = useRef({ x: 0, y: 0, zoom: 1 })
  // The mouse, or the fingers, that are down.
  const pointers = useRef(new Map())

  const measureBoth = () =>
    [frame, svg].map(ref => ref.current.getBoundingClientRect())

  const move = (x, y) => {
    if (!svg.current) return
    const [room, drawing] = measureBoth()
    // A piece of the drawing always stays in view, to drag it back by.
    const keep = (step, start, end) =>
      Math.min(
        Math.max(step, room[start] + 80 - drawing[end]),
        room[end] - 80 - drawing[start]
      )
    view.current.x += keep(x, 'left', 'right')
    view.current.y += keep(y, 'top', 'bottom')
    frame.current.style.setProperty('--x', `${view.current.x}px`)
    frame.current.style.setProperty('--y', `${view.current.y}px`)
  }

  // What is at this point of the window, or in the middle of the frame, stays
  // there.
  const zoom = (factor, point) => {
    if (!svg.current) return
    const before = view.current.zoom
    const after = Math.min(Math.max(before * factor, 0.25), 4)
    const [room, drawing] = measureBoth()
    const middle = ({ left, top, width, height }) => ({
      x: left + width / 2,
      y: top + height / 2,
    })
    const from = point || middle(room)
    const to = middle(drawing)
    const grow = after / before - 1
    view.current.zoom = after
    frame.current.style.setProperty('--zoom', after)
    move((to.x - from.x) * grow, (to.y - from.y) * grow)
  }

  // A pinch on a trackpad arrives as a wheel with Ctrl. React can't keep the
  // browser from zooming the whole page then, so this listens by itself.
  const onWheel = useRef(null)
  onWheel.current = event => {
    event.preventDefault()
    if (event.ctrlKey) {
      // A wheel takes far bigger steps than a pinch.
      const step = Math.min(Math.max(event.deltaY, -22), 22)
      zoom(Math.exp(-step / 100), { x: event.clientX, y: event.clientY })
    } else move(-event.deltaX, -event.deltaY)
  }
  useEffect(() => {
    const element = frame.current
    const listen = event => onWheel.current(event)
    element.addEventListener('wheel', listen, { passive: false })
    return () => element.removeEventListener('wheel', listen)
  }, [frame])

  // Where the pointers are together, and how far apart.
  const grip = () => {
    const [a, b = a] = [...pointers.current.values()]
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      spread: Math.hypot(a.x - b.x, a.y - b.y),
    }
  }

  return {
    zoom,
    onPointerDown: event => {
      if (event.button !== 0 || pointers.current.size === 2) return
      event.currentTarget.setPointerCapture(event.pointerId)
      pointers.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      })
    },
    onPointerMove: event => {
      if (!pointers.current.has(event.pointerId)) return
      const before = grip()
      pointers.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      })
      const after = grip()
      move(after.x - before.x, after.y - before.y)
      if (before.spread && after.spread)
        zoom(after.spread / before.spread, after)
    },
    // Also comes when a pointer is lifted or cancelled.
    onLostPointerCapture: event => pointers.current.delete(event.pointerId),
    onKeyDown: event => {
      const step = {
        ArrowLeft: [40, 0],
        ArrowRight: [-40, 0],
        ArrowUp: [0, 40],
        ArrowDown: [0, -40],
      }[event.key]
      if (step) move(...step)
    },
  }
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
  const canvas = useCanvas(frame, svg)
  const fontsReady = useFonts()
  const [focus, setFocus] = useState(null)
  const [type, setType] = useState(() =>
    localStorage.getItem(storageKey) === 'er' ? 'er' : 'uml'
  )
  const { name: typeName, Box, End } = types[type]

  const entities = get(values, 'domainClassDescriptions')
  const associations = get(values, 'associationDescriptions')
  const dependencies = get(values, 'dependencies')
  const hasVersion = getLocking(values) === 'OPTIMISTIC'

  const { classes, classLinks, tables, tableLinks, missing } = useMemo(() => {
    const named = (entities || []).map(entity => {
      const { className, fields = [] } = entity
      return {
        name: className || '',
        key: get(findKey(fields), 'fieldName'),
        fields: fields
          .filter(field => field.fieldName)
          .map(({ fieldName, classType, unique }) => [
            fieldName,
            classType ? classType.split('.').pop() : '',
            unique,
          ]),
        isDocument: isInMongo(entity, { dependencies }),
      }
    })
    const position = name =>
      name ? named.findIndex(item => item.name === name) : -1
    const found = (associations || [])
      .map(({ firstClassName, secondClassName, assotiationType }) => ({
        from: position(firstClassName),
        to: position(secondClassName),
        kind: kinds[assotiationType],
      }))
      .filter(({ from, to, kind }) => from >= 0 && to >= 0 && kind)
    // Optimistic locking gives every table this column.
    const version = hasVersion ? [['version', 'Long']] : []
    const made = toTables(
      named.map(item => ({ ...item, fields: [...item.fields, ...version] })),
      found
    )
    return {
      missing: (associations || []).length - found.length,
      classes: named.map(({ name, fields }) => ({
        name: name || 'Unnamed',
        fields,
      })),
      classLinks: found,
      tables: made.tables,
      tableLinks: made.links,
    }
  }, [entities, associations, dependencies, hasVersion])

  // Both types share one plan with room for either, so that nothing moves when
  // the type changes. A class and its table have the same position in the lists.
  const shared = useMemo(
    () =>
      room > 0 && fontsReady && tables.length > 0
        ? layout(
            tables.map((table, i) => {
              const size = sizeOfTable(table, measure)
              if (!classes[i]) return size
              const { width, height } = sizeOfClass(classes[i], measure)
              return {
                width: Math.max(size.width, width),
                height: Math.max(size.height, height),
              }
            }),
            tableLinks,
            room
          )
        : null,
    [classes, tables, tableLinks, room, fontsReady]
  )

  const isTables = type === 'er'
  const nodes = isTables ? tables : classes
  const links = isTables ? tableLinks : classLinks
  const plan =
    shared && !isTables
      ? withoutBetween(shared, tableLinks, classes.length)
      : shared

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

  // By its boxes, so that only new links are drawn when the type changes.
  const keyOf = ({ from, to }, i) => {
    const before = links
      .slice(0, i)
      .filter(link => link.from === from && link.to === to)
    return `${from} ${to} ${before.length}`
  }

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
              options={Object.entries(types).map(([key, { note }]) => ({
                key,
                text: `${key.toUpperCase()} (${
                  key === 'er' && isMongoAlone(values) ? 'collections' : note
                })`,
              }))}
              selected={type}
              onChange={choose}
            />
            <div className='diagram-zoom'>
              <button
                type='button'
                className='icon-button'
                onClick={() => canvas.zoom(1 / 1.25)}
                title='Zoom out'
                aria-label='Zoom out'
              >
                <BiZoomOut />
              </button>
              <button
                type='button'
                className='icon-button'
                onClick={() => canvas.zoom(1.25)}
                title='Zoom in'
                aria-label='Zoom in'
              >
                <BiZoomIn />
              </button>
            </div>
            <ExportMenu
              diagram={{
                [isTables ? 'tables' : 'classes']: nodes,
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
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        className='diagram'
        ref={frame}
        role='group'
        aria-label='Diagram. Drag it, or use the arrow keys, to move it.'
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        onPointerDown={canvas.onPointerDown}
        onPointerMove={canvas.onPointerMove}
        onLostPointerCapture={canvas.onLostPointerCapture}
        onKeyDown={canvas.onKeyDown}
      >
        {plan && (
          <svg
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
                key={keyOf(link, i)}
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
