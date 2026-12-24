import PropTypes from 'prop-types'
import React from 'react'
import groupBy from 'lodash/groupBy'

// The folder of a file, from the root of the project
export const getFolder = ({ path }) => path.split('/').slice(2, -1).join('/')

// The files on a phone, by folder
export default function Select({ files, selected, onSelect }) {
  const readable = files.filter(({ language }) => language)
  return (
    <select
      className='explorer-select'
      aria-label='File'
      value={selected.path}
      onChange={event =>
        onSelect(readable.find(({ path }) => path === event.target.value))
      }
    >
      {Object.entries(groupBy(readable, getFolder)).map(([folder, items]) => (
        <optgroup key={folder} label={folder || 'Project'}>
          {items.map(({ path, filename }) => (
            <option key={path} value={path}>
              {filename}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}

Select.propTypes = {
  files: PropTypes.arrayOf(PropTypes.shape({ path: PropTypes.string }))
    .isRequired,
  selected: PropTypes.shape({ path: PropTypes.string.isRequired }).isRequired,
  onSelect: PropTypes.func.isRequired,
}
