// The paper crane: one square sheet with the creases of the origami bird base.
// Every point has a place on the flat sheet and a place in the folded crane, and
// the drawing for any moment in between comes from those two.
// x points right, y up, z at the viewer. The sheet lies on the table, y = 0.

const R = Math.SQRT2
const mix = (a, b, t) => a + (b - a) * t
const mixAll = (a, b, t) => a.map((v, i) => mix(v, b[i], t))
const clamp = t => Math.min(1, Math.max(0, t))
export const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t))

const flat = []
const folded = []
const point = (onSheet, inCrane) => {
  folded.push(inCrane)
  return flat.push(onSheet) - 1
}

const corners = {
  front: [0, 0, R],
  neck: [-R, 0, 0],
  back: [0, 0, -R],
  tail: [R, 0, 0],
}
const along = (corner, t) => corner.map(v => v * t)
const between = (a, b, t) => a.map((v, i) => ((v + b[i]) / 2) * t)

const top = point([0, 0, 0], [0, 0.38, 0])
const facets = []

// Where two flaps meet: the hinge on the crease, and the middle of the edge.
const side = (a, b, x, z) => ({
  hinge: point(between(corners[a], corners[b], 2 - R), [x * 0.42, 0, z * 0.1]),
  edge: point(between(corners[a], corners[b], 1), [x * 0.03, -0.07, z * 0.13]),
})
const sides = {
  neckFront: side('neck', 'front', -1, 1),
  neckBack: side('neck', 'back', -1, -1),
  tailFront: side('tail', 'front', 1, 1),
  tailBack: side('tail', 'back', 1, -1),
}

const wing = (corner, z, left, right) => {
  const root = point(along(corners[corner], 1 - R / 2), [0, 0.02, z * 0.2])
  const tip = point(corners[corner], [0.16, 0.6, z * 1.12])
  ;[left, right].forEach(({ hinge, edge }) => {
    facets.push([top, root, hinge], [root, tip, hinge], [hinge, tip, edge])
  })
}
wing('front', 1, sides.neckFront, sides.tailFront)
wing('back', -1, sides.neckBack, sides.tailBack)

// The neck and the tail are the other two flaps, folded up again at the root.
// Each stop is how far along the flap it is, then its upper and lower edge.
const limb = (corner, x, stops, tipAt, front, back) => {
  const root = point(along(corners[corner], 1 - R / 2), [x * 0.05, -0.03, 0])
  const tip = point(corners[corner], tipAt)
  const spoke = (from, z, edge) =>
    stops.map(([t, upper, lower]) => {
      const [px, py] = edge === 'lower' ? lower : upper
      return point(mixAll(flat[from], corners[corner], t), [px, py, z])
    })
  const middle = [root, ...spoke(root, 0, 'upper')]
  ;[
    [front, 1],
    [back, -1],
  ].forEach(([{ hinge, edge }, z]) => {
    const lower = [hinge, ...spoke(hinge, z * 0.05, 'lower')]
    const upper = [edge, ...spoke(edge, z * 0.03, 'upper')]
    facets.push([top, root, hinge])
    ;[middle, upper].forEach(line => {
      stops.forEach((_, i) =>
        facets.push(
          [line[i], lower[i], line[i + 1]],
          [line[i + 1], lower[i], lower[i + 1]]
        )
      )
      facets.push([line[stops.length], lower[stops.length], tip])
    })
  })
}
limb(
  'neck',
  -1,
  [
    [0.14, [-0.1, -0.16], [-0.34, -0.2]],
    [0.8, [-0.88, 0.88], [-1.01, 0.74]],
  ],
  [-1.36, 0.6, 0],
  sides.neckFront,
  sides.neckBack
)
limb(
  'tail',
  1,
  [[0.14, [0.1, -0.16], [0.34, -0.2]]],
  [1.2, 0.95, 0],
  sides.tailFront,
  sides.tailBack
)

// All facets show the same side of the paper when the sheet is flat.
facets.forEach(facet => {
  const [a, b, c] = facet.map(i => flat[i])
  if ((b[2] - a[2]) * (c[0] - a[0]) < (b[0] - a[0]) * (c[2] - a[2]))
    facet.reverse()
})

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const creases = Object.values(
  Object.fromEntries(
    facets.flatMap(([a, b, c]) =>
      [
        [a, b],
        [b, c],
        [c, a],
      ].map(pair => {
        const [i, j] = pair.sort((p, q) => p - q)
        return [
          `${i}-${j}`,
          [i, j, distance(folded[i], folded[j]), distance(flat[i], flat[j])],
        ]
      })
    )
  )
)

// Straight lines between the two shapes would shrink the paper on the way, so
// every crease is pulled back to the length it should have.
const shape = open => {
  const points = flat.map((to, i) => mixAll(folded[i], to, ease(open)))
  if (open <= 0 || open >= 1) return points
  for (let round = 0; round < 12; round += 1) {
    creases.forEach(([i, j, from, to]) => {
      const a = points[i]
      const b = points[j]
      const now = distance(a, b) || 1
      const pull = ((now - mix(from, to, ease(open))) / now) * 0.25
      for (let k = 0; k < 3; k += 1) {
        const move = (b[k] - a[k]) * pull
        a[k] += move
        b[k] -= move
      }
    })
  }
  return points
}

const rotate = ([x, y, z], yaw, pitch) => {
  const rx = x * Math.cos(yaw) + z * Math.sin(yaw)
  const rz = z * Math.cos(yaw) - x * Math.sin(yaw)
  return [
    rx,
    y * Math.cos(pitch) - rz * Math.sin(pitch),
    rz * Math.cos(pitch) + y * Math.sin(pitch),
  ]
}

const light = [-0.42, 0.78, 0.46]
const dark = [38, 118, 84]
const paper = [233, 245, 234]
const inside = [51, 255, 102]

const isTurned = (p, q, r) =>
  (q[0] - p[0]) * (r[1] - p[1]) > (q[1] - p[1]) * (r[0] - p[0])

/**
 * The crane at one moment, from folded (open = 0) to a flat square (open = 1)
 * that fills -1 to 1 both ways. Facets come sorted from far to near.
 */
export const drawCrane = (open, turn = 0, tilt = 0) => {
  const seen = ease(open)
  const yaw = mix(-0.9 + turn, Math.PI / 4, seen)
  const pitch = mix(0.6 + tilt, Math.PI / 2, seen)
  const points = shape(open)
  const look = p => {
    const [x, y, z] = rotate(p, yaw, pitch)
    const near = 1 + z * 0.13 * (1 - seen)
    return [x * near, -y * near, z]
  }
  const view = points.map(look)
  const ground = mix(-0.24, 0, seen)
  const cast = points.map(([x, y, z]) => {
    const fall = (y - ground) / light[1]
    return look([x - light[0] * fall, ground, z - light[2] * fall])
  })
  const faces = facets.map(facet => {
    const [a, b, c] = facet.map(i => points[i])
    const u = b.map((v, i) => v - a[i])
    const w = c.map((v, i) => v - a[i])
    const n = [
      u[1] * w[2] - u[2] * w[1],
      u[2] * w[0] - u[0] * w[2],
      u[0] * w[1] - u[1] * w[0],
    ]
    const size = Math.hypot(...n) || 1
    const [p, q, r] = facet.map(i => view[i])
    const back = isTurned(p, q, r)
    const lit =
      ((back ? -1 : 1) * n.reduce((sum, v, i) => sum + v * light[i], 0)) / size
    const shade = mix(clamp(0.5 + lit * 0.55), 1, seen ** 3)
    return {
      points: [p, q, r],
      // Wound the same way, so overlapping shadows add up to one shape.
      shadow: isTurned(...facet.map(i => cast[i]))
        ? facet.map(i => cast[i])
        : facet.map(i => cast[i]).reverse(),
      depth: (p[2] + q[2] + r[2]) / 3,
      fill: `rgb(${mixAll(dark, back ? inside : paper, shade)
        .map(Math.round)
        .join()})`,
    }
  })
  return faces.sort((a, b) => a.depth - b.depth)
}
