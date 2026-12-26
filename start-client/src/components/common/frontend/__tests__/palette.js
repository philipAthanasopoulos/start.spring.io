import {
  arrange,
  getContrast,
  getTheme,
  pickColors,
  readColors,
  writeTheme,
} from '../palette'

describe('writeTheme', () => {
  // The API has a test with the same palettes and the same texts.
  it('should write the colors of the pages', () => {
    expect(writeTheme(['#16324f', '#1f7a6d', '#f4f2ec'])).toBe(`:root {
  --navbar: #16324f;
  --on-navbar: #ffffff;
  --primary: #1f7a6d;
  --primary-hover: #1a685d;
  --on-primary: #ffffff;
  --accent: #1f7a6d;
  --on-accent: #ffffff;
  --highlight: #16324f;
  --on-highlight: #ffffff;
  --page: #f4f2ec;
  --surface: #ffffff;
  --ink: #1c1f23;
  --muted: color-mix(in srgb, var(--ink) 70%, var(--surface));
  --line: color-mix(in srgb, var(--ink) 16%, var(--surface));
  --link: #1f7a6d;
  --danger: #b3261e;
  color-scheme: light;
}
`)
    expect(writeTheme(['#0b132b', '#3a506b', '#1c2541', '#ffd166', '#5bc0be']))
      .toBe(`:root {
  --navbar: #0b132b;
  --on-navbar: #ffffff;
  --primary: #3a506b;
  --primary-hover: #31445b;
  --on-primary: #ffffff;
  --accent: #ffd166;
  --on-accent: #000000;
  --highlight: #5bc0be;
  --on-highlight: #000000;
  --page: #1c2541;
  --surface: #2c344e;
  --ink: #f4f5f6;
  --muted: color-mix(in srgb, var(--ink) 70%, var(--surface));
  --line: color-mix(in srgb, var(--ink) 16%, var(--surface));
  --link: #97a2b1;
  --danger: #ffb4ab;
  color-scheme: dark;
}
`)
    const { colors } = getTheme(['#ffd166', '#5bc0be', '#8ecae6'])
    expect(colors).toMatchObject({
      'on-navbar': '#000000',
      'primary-hover': '#74c9c8',
      'on-primary': '#000000',
      page: '#eef7fb',
      link: '#367171',
    })
  })

  it('should be easy to read with any palette', () => {
    const steps = ['00', '55', 'aa', 'ff']
    const colors = steps.flatMap(red =>
      steps.flatMap(green => steps.map(blue => `#${red}${green}${blue}`))
    )
    const weak = colors.flatMap(third =>
      colors.flatMap((other, i) => {
        const { colors: theme } = getTheme([
          other,
          colors[(i * 7) % colors.length],
          third,
        ])
        const pairs = [
          ['on-navbar', 'navbar'],
          ['on-primary', 'primary'],
          ['on-primary', 'primary-hover'],
          ['ink', 'page'],
          ['ink', 'surface'],
          ['link', 'page'],
          ['link', 'surface'],
          ['danger', 'surface'],
        ]
        return pairs
          .filter(([text, back]) => getContrast(theme[text], theme[back]) < 4.5)
          .map(pair => `${other} ${third}: ${pair}`)
      })
    )
    expect(weak).toEqual([])
  })
})

describe('readColors', () => {
  it('should find them in any text, each of them once', () => {
    expect(
      readColors(
        '--a: #264653ff; --b: #ABC; color: rgb(42, 157, 143); $a: rgba(38, 70, 83, 1); top: #12345;'
      )
    ).toEqual(['#264653', '#aabbcc', '#2a9d8f'])
    expect(readColors('https://coolors.co/264653-2a9d8f-e9c46a')).toEqual([
      '#264653',
      '#2a9d8f',
      '#e9c46a',
    ])
    expect(readColors('["264653","2a9d8f"]')).toEqual(['#264653', '#2a9d8f'])
    expect(readColors('No colors in here, not even rgb(1)')).toEqual([])
  })
})

describe('pickColors', () => {
  it('should take the most used ones, without shades and edges', () => {
    const fill = (count, ...pixel) => Array(count).fill(pixel).flat()
    expect(
      pickColors(
        Uint8ClampedArray.from([
          ...fill(300, 231, 111, 81, 255),
          ...fill(200, 38, 70, 83, 255),
          ...fill(150, 40, 71, 85, 255),
          ...fill(100, 255, 255, 255, 255),
          ...fill(500, 1, 2, 3, 0),
          ...fill(5, 0, 255, 0, 255),
        ])
      )
    ).toEqual(['#264653', '#e76f51', '#ffffff'])
  })
})

describe('arrange', () => {
  it('should give each color the place that suits it', () => {
    expect(arrange(['#e9c46a', '#ffffff', '#264653', '#e76f51'])).toEqual([
      '#264653',
      '#e76f51',
      '#ffffff',
      '#e9c46a',
    ])
    expect(
      arrange([
        '#111111',
        '#222222',
        '#333333',
        '#444444',
        '#555555',
        '#ffffff',
      ])
    ).toHaveLength(5)
  })
})
