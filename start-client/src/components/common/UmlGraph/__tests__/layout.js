import layout, { withoutBetween } from '../layout'

const boxOf = () => ({ width: 160, height: 104 })
const sizes = count => Array.from({ length: count }, boxOf)

const overlap = (a, b) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height

describe('layout', () => {
  it('should place linked boxes from left to right', () => {
    const { boxes, lines } = layout(sizes(2), [{ from: 0, to: 1 }], 1000)
    expect(boxes[0].x + boxes[0].width).toBeLessThan(boxes[1].x)
    const { points } = lines[0]
    expect(points[0].x).toBe(boxes[0].x + boxes[0].width)
    expect(points[points.length - 1].x).toBe(boxes[1].x)
  })

  it('should stack linked boxes when there is little room', () => {
    const { boxes, vertical } = layout(sizes(2), [{ from: 0, to: 1 }], 300)
    expect(vertical).toBe(true)
    expect(boxes[0].y + boxes[0].height).toBeLessThan(boxes[1].y)
  })

  it('should keep boxes apart and inside the drawing', () => {
    const { boxes, lines, width, height } = layout(
      sizes(7),
      [
        { from: 0, to: 1 },
        { from: 0, to: 1 },
        { from: 1, to: 2 },
        { from: 0, to: 2 },
        { from: 3, to: 3 },
        { from: 3, to: 3 },
        { from: 2, to: 0 },
      ],
      1000
    )
    expect(lines.filter(Boolean)).toHaveLength(7)
    lines.forEach(({ points }) =>
      points.forEach(({ x, y }) => {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(width)
        expect(y).toBeLessThanOrEqual(height)
      })
    )
    boxes.forEach((box, i) => {
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
      expect(box.y + box.height).toBeLessThanOrEqual(height)
      boxes.slice(i + 1).forEach(other => {
        expect(overlap(box, other)).toBe(false)
      })
    })
  })

  it('should keep everything in place without the tables in between', () => {
    // 0 and 1 are linked through table 3, and 2 is linked to itself through 4.
    const links = [
      { from: 0, to: 3 },
      { from: 3, to: 1 },
      { from: 1, to: 2 },
      { from: 2, to: 4 },
      { from: 4, to: 2 },
    ]
    const plan = layout(sizes(5), links, 1000)
    const { boxes, lines, width, height } = withoutBetween(plan, links, 3)
    expect({ width, height }).toEqual({
      width: plan.width,
      height: plan.height,
    })
    expect(boxes).toEqual(plan.boxes.slice(0, 3))
    expect(lines).toHaveLength(3)
    expect(lines[1]).toBe(plan.lines[2])
    ;[
      [lines[0], plan.lines[0], plan.lines[1]],
      [lines[2], plan.lines[3], plan.lines[4]],
    ].forEach(([line, first, second]) => {
      expect(line.ends).toEqual([first.ends[0], second.ends[1]])
      expect(line.path.match(/M/g)).toHaveLength(1)
    })
  })
})
