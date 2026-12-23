import layout from '../layout'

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
})
