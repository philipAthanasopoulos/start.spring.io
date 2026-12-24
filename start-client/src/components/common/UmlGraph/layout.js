import dagre from '@dagrejs/dagre'

import { signLength } from './signs'

const gap = 56
const loop = 34
const nested = 10

// Groups the boxes that are linked to each other, directly or not.
const findIslands = (count, links) => {
  const island = Array.from({ length: count }, (_, i) => i)
  links.forEach(({ from, to }) => {
    const [a, b] = [island[from], island[to]]
    island.forEach((value, i) => {
      if (value === b) island[i] = a
    })
  })
  const groups = [...new Set(island)].map(id =>
    island.map((_, i) => i).filter(i => island[i] === id)
  )
  // Linked boxes first, single ones after them.
  return [
    ...groups.filter(group => group.length > 1),
    ...groups.filter(group => group.length === 1),
  ]
}

// Places the ends of the links along the side of the box they touch, in the
// order of where they lead, so they don't cross right away.
const spreadPorts = (ends, boxes, vertical) => {
  const sides = new Map()
  const points = new Map()
  ends.forEach(end => {
    const key = `${end.node} ${end.direction}`
    sides.set(key, [...(sides.get(key) || []), end])
  })
  sides.forEach(side => {
    const { node, direction } = side[0]
    const { x, y, width, height } = boxes[node]
    const length = vertical ? width : height
    const step = Math.min(56, (length - 24) / side.length)
    side
      .sort((a, b) => a.towards - b.towards)
      .forEach((end, i) => {
        const shift = length / 2 + (i - (side.length - 1) / 2) * step
        const edge = direction > 0 ? 1 : 0
        points.set(
          end,
          vertical
            ? { x: x + shift, y: y + edge * height }
            : { x: x + edge * width, y: y + shift }
        )
      })
  })
  return points
}

const placeIsland = (nodes, links, sizes, vertical) => {
  const graph = new dagre.graphlib.Graph({ multigraph: true })
  graph.setGraph({
    rankdir: vertical ? 'TB' : 'LR',
    nodesep: 44,
    ranksep: (vertical ? 76 : 116) + signLength,
  })
  nodes.forEach(i => {
    // Room for the loops of a box that is linked to itself.
    const loops = links.filter(({ from, to }) => from === i && to === i).length
    const extra = loops && 2 * (loop + (loops - 1) * nested)
    graph.setNode(String(i), {
      width: sizes[i].width + extra,
      height: sizes[i].height + extra,
    })
  })
  const straight = links.filter(link => link.from !== link.to)
  straight.forEach(link =>
    graph.setEdge(String(link.from), String(link.to), {}, String(link.index))
  )
  dagre.layout(graph)

  const boxes = {}
  nodes.forEach(i => {
    const { x, y } = graph.node(String(i))
    const { width, height } = sizes[i]
    boxes[i] = { x: x - width / 2, y: y - height / 2, width, height }
  })

  const across = vertical ? 'x' : 'y'
  const along = vertical ? 'y' : 'x'
  const lines = straight.map(link => {
    const { points } = graph.edge(
      String(link.from),
      String(link.to),
      String(link.index)
    )
    // Between neighbours one curve is enough. Longer links need the points
    // that lead them around the boxes in between.
    const between = points.length > 3 ? points.slice(1, -1) : []
    const direction = Math.sign(
      graph.node(String(link.to))[along] - graph.node(String(link.from))[along]
    )
    const next = between[0] || graph.node(String(link.to))
    const last = between[between.length - 1] || graph.node(String(link.from))
    return {
      link,
      between,
      start: { node: link.from, direction, towards: next[across] },
      end: { node: link.to, direction: -direction, towards: last[across] },
    }
  })
  const ports = spreadPorts(
    lines.flatMap(({ start, end }) => [start, end]),
    boxes,
    vertical
  )

  return {
    width: graph.graph().width,
    height: graph.graph().height,
    boxes,
    lines: [
      ...lines.map(({ link, between, start, end }) => {
        const [first, last] = [ports.get(start), ports.get(end)]
        const out = [start, end].map(({ direction }) =>
          vertical ? [0, direction] : [direction, 0]
        )
        const stubs = [first, last].map(({ x, y }, i) => ({
          x: x + out[i][0] * signLength,
          y: y + out[i][1] * signLength,
        }))
        return {
          index: link.index,
          points: [first, stubs[0], ...between, stubs[1], last],
          out,
        }
      }),
      ...links
        .filter(link => link.from === link.to)
        .map((link, _, loops) => {
          const { x, y, width } = boxes[link.from]
          const right = x + width
          const nth = loops.filter(
            other => other.from === link.from && other.index < link.index
          ).length
          const reach = 26 + nth * nested
          const inset = nth * 22
          return {
            index: link.index,
            isLoop: true,
            points: [
              { x: right, y: y + 26 + inset },
              { x: right + reach, y: y + 26 + inset },
              { x: right + reach, y: y - reach },
              { x: right - 40 - inset, y: y - reach },
              { x: right - 40 - inset, y },
            ],
            out: [
              [1, 0],
              [0, -1],
            ],
          }
        }),
    ],
  }
}

const draw = ({ points, isLoop }, vertical) =>
  points.slice(1).reduce((path, { x, y }, i) => {
    const isStub = i === 0 || i === points.length - 2
    if (isLoop || isStub) return `${path} L ${x} ${y}`
    const from = points[i]
    const half = vertical ? (from.y + y) / 2 : (from.x + x) / 2
    return vertical
      ? `${path} C ${from.x} ${half} ${x} ${half} ${x} ${y}`
      : `${path} C ${half} ${from.y} ${half} ${y} ${x} ${y}`
  }, `M ${points[0].x} ${points[0].y}`)

// Where the count goes: beside the line, and outside of a loop. The line leaves
// its box sideways, or up or down.
const placeCount = ({ x, y }, [outX, outY], isLoop) =>
  outX
    ? {
        x: x + outX * 14,
        y: isLoop ? y + 19 : y - 7,
        textAnchor: outX > 0 ? 'start' : 'end',
      }
    : {
        x: isLoop ? x - 9 : x + 9,
        y: outY > 0 ? y + 24 : y - 12,
        textAnchor: isLoop ? 'end' : 'start',
      }

const drawArrow = ({ x, y }, [outX, outY]) =>
  outX
    ? `${x},${y} ${x + outX * 12},${y - 6} ${x + outX * 12},${y + 6}`
    : `${x},${y} ${x - 6},${y + outY * 12} ${x + 6},${y + outY * 12}`

const describeEnds = ({ points, out, isLoop }) =>
  [points[0], points[points.length - 1]].map((point, end) => ({
    point,
    out: out[end],
    count: placeCount(point, out[end], isLoop),
    arrow: drawArrow(point, out[end]),
  }))

const arrange = (sizes, links, room, vertical) => {
  const numbered = links.map((link, index) => ({ ...link, index }))

  const boxes = []
  const lines = []
  let x = 0
  let y = 0
  let rowHeight = 0
  let width = 0
  // Islands go side by side, and onto the next row when there is no room left.
  findIslands(sizes.length, links).forEach(nodes => {
    const island = placeIsland(
      nodes,
      numbered.filter(link => nodes.includes(link.from)),
      sizes,
      vertical
    )
    if (x > 0 && x + island.width > room) {
      x = 0
      y += rowHeight + gap
      rowHeight = 0
    }
    const move = point => ({ ...point, x: point.x + x, y: point.y + y })
    nodes.forEach(i => {
      boxes[i] = move(island.boxes[i])
    })
    island.lines.forEach(line => {
      const points = line.points.map(move)
      lines[line.index] = {
        points,
        ends: describeEnds({ ...line, points }),
        path: draw({ ...line, points }, vertical),
      }
    })
    x += island.width + gap
    width = Math.max(width, x - gap)
    rowHeight = Math.max(rowHeight, island.height)
  })

  return { boxes, lines, width, height: y + rowHeight, vertical }
}

// Returns where every box and link goes. `sizes` are { width, height }, and
// `links` are { from, to } with the positions of the boxes. The diagram reads
// from left to right, or from top to bottom if that is too wide for the room.
export default function layout(sizes, links, room) {
  const wide = arrange(sizes, links, room, false)
  if (room / wide.width >= 0.8) return wide
  const tall = arrange(sizes, links, room, true)
  return tall.width < wide.width ? tall : wide
}

// Leaves out the boxes from `count` on, which are the tables between two others.
// Everything else stays in place, and the two lines of such a table become one
// that goes on where the table would be.
export const withoutBetween = (plan, links, count) => ({
  ...plan,
  boxes: plan.boxes.slice(0, count),
  lines: plan.lines.flatMap((line, i) => {
    if (links[i].from >= count) return []
    if (links[i].to < count) return [line]
    const rest = plan.lines[i + 1]
    return [
      {
        points: [...line.points, ...rest.points],
        ends: [line.ends[0], rest.ends[1]],
        path: `${line.path} L${rest.path.slice(1)}`,
      },
    ]
  }),
})
