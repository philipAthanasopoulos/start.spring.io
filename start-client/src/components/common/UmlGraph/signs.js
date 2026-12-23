// Crow's foot signs: a bar for one, a circle for none, and a foot for many.
export const circle = { away: 20, radius: 5 }
export const signLength = circle.away + circle.radius + 1

const foot = 14

// Where something is, seen from the end of a line that leaves its box in the
// direction of `out`.
const place = ({ x, y }, [outX, outY], away, aside = 0) => ({
  x: x + outX * away + outY * aside,
  y: y + outY * away + outX * aside,
})

// Returns the path of a sign, and the middle of its circle if it has one.
export default function drawSign({ point, out }, sign) {
  const at = (away, aside) => {
    const { x, y } = place(point, out, away, aside)
    return `${x} ${y}`
  }
  const bar = away => `M ${at(away, -8)} L ${at(away, 8)}`
  return {
    path: {
      one: `${bar(9)} ${bar(16)}`,
      maybe: bar(10),
      many: `M ${at(0, -8)} L ${at(foot, 0)} L ${at(0, 8)}`,
    }[sign],
    middle: sign === 'one' ? null : place(point, out, circle.away),
  }
}
