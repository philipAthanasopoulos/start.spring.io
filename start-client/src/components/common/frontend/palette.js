// The colours of the generated pages. The API does the same with a palette, so
// the preview shows what the project gets.

// What each colour of a palette is for, in the order that the API takes them
export const roles = ['Navbar', 'Buttons', 'Background', 'Accent', 'Accent 2']
export const minColors = 3
export const maxColors = roles.length

export const defaultPalette = ['#16324f', '#1f7a6d', '#f4f2ec']

const white = '#ffffff'
const black = '#000000'

const parse = color => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16))

const format = rgb =>
  `#${rgb.map(part => Math.round(part).toString(16).padStart(2, '0')).join('')}`

const mix = (color, other, share) => {
  const to = parse(other)
  return format(parse(color).map((part, i) => part + (to[i] - part) * share))
}

// How bright a colour looks, from 0 to 1, as WCAG measures it
const getLuminance = color => {
  const [red, green, blue] = parse(color).map(part => {
    const value = part / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

export const getContrast = (color, other) => {
  const [dark, light] = [color, other].map(getLuminance).sort((a, b) => a - b)
  return (light + 0.05) / (dark + 0.05)
}

// One of the two can be read on any colour.
const getTextOn = color =>
  getContrast(color, white) >= getContrast(color, black) ? white : black

export const getTheme = palette => {
  const [navbar, primary, third, accent = primary, highlight = navbar] = palette
  const isDark = getLuminance(third) <= 0.05
  // A colour in between is too loud for a whole page.
  const page =
    isDark || getLuminance(third) >= 0.7 ? third : mix(third, white, 0.85)
  const surface = isDark ? mix(page, white, 0.07) : white
  const onPrimary = getTextOn(primary)
  let link = primary
  while (getContrast(link, isDark ? surface : page) < 4.5) {
    link = mix(link, isDark ? white : black, 0.1)
  }
  return {
    isDark,
    colors: {
      navbar,
      'on-navbar': getTextOn(navbar),
      primary,
      // Away from the colour of its text, which stays as easy to read
      'primary-hover': mix(primary, onPrimary === white ? black : white, 0.15),
      'on-primary': onPrimary,
      accent,
      'on-accent': getTextOn(accent),
      highlight,
      'on-highlight': getTextOn(highlight),
      page,
      surface,
      ink: isDark ? '#f4f5f6' : '#1c1f23',
      muted: 'color-mix(in srgb, var(--ink) 70%, var(--surface))',
      line: 'color-mix(in srgb, var(--ink) 16%, var(--surface))',
      link,
      danger: isDark ? '#ffb4ab' : '#b3261e',
    },
  }
}

export const writeTheme = palette => {
  const { isDark, colors } = getTheme(palette)
  return `:root {
${Object.entries(colors)
  .map(([name, color]) => `  --${name}: ${color};`)
  .join('\n')}
  color-scheme: ${isDark ? 'dark' : 'light'};
}
`
}

const toHex = text => {
  if (text.startsWith('rgb')) {
    const parts = (text.match(/[\d.]+/g) || []).slice(0, 3).map(Number)
    return parts.length === 3 && parts.every(part => part <= 255)
      ? format(parts)
      : null
  }
  const digits = text.replace('#', '')
  if (![3, 4, 6, 8].includes(digits.length)) return null
  const all = digits.length < 6 ? digits.replace(/./g, '$&$&') : digits
  return `#${all.slice(0, 6).toLowerCase()}`
}

// The colours in a text, like a stylesheet or the address of a palette. Those
// without a # can be plain words, so they only count if there are no others.
export const readColors = text => {
  const find = pattern => [
    ...new Set((text.match(pattern) || []).map(toHex).filter(Boolean)),
  ]
  const marked = find(/#[\da-f]{3,8}\b|\brgba?\([^)]*\)/gi)
  return marked.length > 0 ? marked : find(/\b[\da-f]{6}\b/gi)
}

const getDistance = (color, other) => {
  const to = parse(other)
  return Math.hypot(...parse(color).map((part, i) => part - to[i]))
}

// The colours of a picture that has these pixels, the most used ones first.
// Those that look nearly the same count as one, and edges don't count.
export const pickColors = pixels => {
  const counts = new Map()
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] > 127) {
      const color = format([...pixels.slice(i, i + 3)])
      counts.set(color, (counts.get(color) || 0) + 1)
    }
  }
  const byCount = (a, b) => b.count - a.count
  const groups = []
  let total = 0
  ;[...counts]
    .map(([color, count]) => ({ color, count }))
    .sort(byCount)
    .forEach(({ color, count }) => {
      const group = groups.find(other => getDistance(color, other.color) < 24)
      if (group) group.count += count
      else groups.push({ color, count })
      total += count
    })
  return groups
    .filter(({ count }) => count > total / 50)
    .sort(byCount)
    .map(({ color }) => color)
}

const getStrength = color => {
  const parts = parse(color)
  return Math.max(...parts) - Math.min(...parts)
}

// Gives each colour of a file the place that suits it: the darkest one is for
// the navbar, the lightest for the background, and the strongest for buttons.
export const arrange = colors => {
  const sorted = colors
    .slice(0, maxColors)
    .sort((a, b) => getLuminance(a) - getLuminance(b))
  const navbar = sorted.shift()
  const page = sorted.pop()
  const [primary, ...accents] = sorted.sort(
    (a, b) => getStrength(b) - getStrength(a)
  )
  return [navbar, primary, page, ...accents]
}
