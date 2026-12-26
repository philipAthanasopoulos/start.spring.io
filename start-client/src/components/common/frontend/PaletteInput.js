import PropTypes from 'prop-types'
import React, { useState } from 'react'
import { BiPlus, BiX } from 'react-icons/bi'
import { toast } from 'react-toastify'

import Upload from '../form/Upload'
import { count } from '../builder/controllers'
import { isPicture, readPixels } from '../../utils/Images'
import {
  arrange,
  defaultPalette,
  maxColors,
  minColors,
  pickColors,
  readColors,
  roles,
} from './palette'

const maxSize = 10 * 1024 * 1024
const firstAccents = ['#e9a23b', '#c8553d']

const read = async file =>
  isPicture(file)
    ? pickColors(await readPixels(file))
    : readColors(await file.text())

// Three to five colours, each with its place on the pages
export default function PaletteInput({ palette, onChange }) {
  // All colours of the last file, which every place can also get
  const [found, setFound] = useState([])

  const upload = async file => {
    const colors = file.size > maxSize ? [] : await read(file).catch(() => [])
    if (colors.length < minColors) {
      toast.error(
        `${file.name} has ${colors.length > 0 ? 'only ' : ''}${count(
          colors.length,
          'color'
        )}. A palette needs ${minColors} to ${maxColors}.`
      )
      return
    }
    setFound(colors.slice(0, 20))
    onChange(arrange(colors))
  }

  const set = (index, color) =>
    onChange(Object.assign([...palette], { [index]: color }))

  return (
    <>
      <div className='swatches'>
        {palette.map((color, index) => (
          <div key={roles[index]} className='swatch'>
            <input
              type='color'
              id={`color-${index}`}
              list='palette-colors'
              value={color}
              onChange={event => set(index, event.target.value)}
            />
            <label htmlFor={`color-${index}`}>{roles[index]}</label>
            {index >= minColors && (
              <button
                type='button'
                className='icon-button'
                aria-label={`Remove ${roles[index]}`}
                onClick={() => onChange(palette.filter((_, i) => i !== index))}
              >
                <BiX />
              </button>
            )}
          </div>
        ))}
        {palette.length < maxColors && (
          <button
            type='button'
            className='swatch swatch-add'
            onClick={() =>
              onChange([...palette, firstAccents[palette.length - minColors]])
            }
          >
            <BiPlus />
            <span>{roles[palette.length]}</span>
          </button>
        )}
      </div>
      {found.some(color => !palette.includes(color)) && (
        <p className='page-note'>
          {found.length} colors found. Click one above to swap in another.
        </p>
      )}
      <datalist id='palette-colors'>
        {[...new Set([...found, ...palette])].map(color => (
          <option key={color}>{color}</option>
        ))}
      </datalist>
      <div className='upload-row'>
        <Upload
          id='upload-palette'
          label='Palette file'
          accept='image/*,.css,.scss,.less,.json,.txt,.csv'
          title='Take the colors of a picture, a stylesheet or a list'
          onFile={upload}
        >
          Upload palette
        </Upload>
        {`${palette}` !== `${defaultPalette}` && (
          <button
            type='button'
            className='text-link'
            onClick={() => {
              setFound([])
              onChange(defaultPalette)
            }}
          >
            Reset
          </button>
        )}
      </div>
    </>
  )
}

PaletteInput.propTypes = {
  palette: PropTypes.arrayOf(PropTypes.string).isRequired,
  onChange: PropTypes.func.isRequired,
}
