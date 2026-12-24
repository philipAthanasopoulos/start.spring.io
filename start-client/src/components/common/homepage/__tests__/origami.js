import { drawCrane } from '../origami'

const areaOf = ([a, b, c]) =>
  Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2
const total = faces =>
  faces.reduce((sum, { points }) => sum + areaOf(points), 0)

describe('drawCrane', () => {
  it('should unfold into one flat square without gaps or overlaps', () => {
    const faces = drawCrane(1, 0.3, 0.1)
    const all = faces.flatMap(({ points }) => points.map(p => p.slice(0, 2)))
    all.flat().forEach(v => expect(Math.abs(v)).toBeLessThan(1.0001))
    // The whole of the square from -1 to 1, which is where the sheet goes.
    expect(total(faces)).toBeCloseTo(4)
    // The sheet that takes over is this colour.
    faces.forEach(({ fill }) => expect(fill).toBe('rgb(233,245,234)'))
  })

  it('should give usable shapes all the way', () => {
    ;[0, 0.25, 0.5, 0.75].forEach(open => {
      const faces = drawCrane(open)
      expect(faces).toHaveLength(48)
      expect(faces.flatMap(f => f.points.flat()).every(Number.isFinite)).toBe(
        true
      )
      expect(faces[0].depth).toBeLessThanOrEqual(faces[47].depth)
    })
  })
})
