import bold from '../../../fonts/metropolis-bold-webfont.woff2'
import regular from '../../../fonts/metropolis-regular-webfont.woff2'

const margin = 32
const sharpness = 2
const types = { png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml' }

const toDataUrl = blob =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })

// An image can't use the fonts of the page, so they go inside it.
const embedFont = async (url, weight) => {
  const response = await fetch(url)
  const data = await toDataUrl(await response.blob())
  return `@font-face{font-family:Metropolis;font-weight:${weight};src:url(${data})}`
}

const create = (name, attributes) => {
  const element = document.createElementNS('http://www.w3.org/2000/svg', name)
  Object.entries(attributes).forEach(([key, value]) =>
    element.setAttribute(key, value)
  )
  return element
}

// Turns an <svg> on the page into an image file: 'png', 'jpg' or 'svg'.
export default async function toImage(svg, format, background) {
  const copy = svg.cloneNode(true)
  // Nothing is pointed at in the image.
  copy
    .querySelectorAll('[opacity]')
    .forEach(element => element.removeAttribute('opacity'))

  const { x, y, width, height } = svg.viewBox.baseVal
  const size = { width: width + 2 * margin, height: height + 2 * margin }
  const corner = { x: x - margin, y: y - margin }
  copy.setAttribute('width', size.width)
  copy.setAttribute('height', size.height)
  copy.setAttribute(
    'viewBox',
    `${corner.x} ${corner.y} ${size.width} ${size.height}`
  )
  const style = create('style', {})
  style.textContent = (
    await Promise.all([embedFont(regular, 400), embedFont(bold, 600)])
  ).join('')
  copy.prepend(style, create('rect', { ...corner, ...size, fill: background }))
  const text = new XMLSerializer().serializeToString(copy)
  if (format === 'svg') return new Blob([text], { type: types.svg })

  const image = new Image()
  image.src = `data:${types.svg},${encodeURIComponent(text)}`
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = size.width * sharpness
  canvas.height = size.height * sharpness
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => (blob ? resolve(blob) : reject(new Error('Image too large'))),
      types[format],
      0.95
    )
  })
}
