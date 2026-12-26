// Reads pictures in the browser. They only leave it with the project.

const isSvg = ({ name, type }) =>
  type === 'image/svg+xml' || /\.svg$/i.test(name)

export const isPicture = file => file.type.startsWith('image/') && !isSvg(file)

// Other pictures are made smaller, but an SVG goes along as it is.
export const isTooLarge = file => isSvg(file) && file.size > 500 * 1024

const draw = async (file, getSize, smooth) => {
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  Object.assign(canvas, getSize(bitmap))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.imageSmoothingEnabled = smooth
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return { canvas, context }
}

// Small, and without colours that are mixed from two others
export const readPixels = async file => {
  const size = 96
  const { context } = await draw(
    file,
    () => ({ width: size, height: size }),
    false
  )
  return context.getImageData(0, 0, size, size).data
}

const readSvg = async file => {
  const url = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(new Blob([file], { type: 'image/svg+xml' }))
  })
  // Fails if it is something else with the name of a picture.
  const image = new Image()
  image.src = url
  await image.decode()
  return url
}

// As the address of a picture that is large enough for the navbar and the tab
// of the browser. The API takes PNG and SVG.
export const readLogo = async file => {
  if (isSvg(file)) return readSvg(file)
  const { canvas } = await draw(
    file,
    ({ width, height }) => {
      const scale = Math.min(1, 512 / Math.max(width, height))
      return {
        width: Math.max(1, Math.round(width * scale)),
        height: Math.max(1, Math.round(height * scale)),
      }
    },
    true
  )
  return canvas.toDataURL('image/png')
}
