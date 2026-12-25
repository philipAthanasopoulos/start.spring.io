import PropTypes from 'prop-types'
import React from 'react'

import FolderTree from '../layout/FolderTree'

// Choices that show the folders they make
export default function FolderOptions({
  labelledBy,
  options,
  selected,
  onChange,
}) {
  return (
    <div
      className='folder-options'
      role='radiogroup'
      aria-labelledby={labelledBy}
    >
      {options.map(({ key, text, hint, items }) => {
        const id = `${labelledBy}-${key}`
        return (
          <label key={key} htmlFor={id} className='radio folder-option'>
            <input
              id={id}
              type='radio'
              name={labelledBy}
              value={key}
              checked={selected === key}
              aria-labelledby={`${id}-text`}
              aria-describedby={`${id}-folders`}
              onChange={() => onChange(key)}
            />
            <span className='radio-content'>
              <span id={`${id}-text`} className='folder-option-text'>
                {text} <small>{hint}</small>
              </span>
              <span id={`${id}-folders`}>
                <FolderTree items={items} />
              </span>
            </span>
          </label>
        )
      })}
    </div>
  )
}

FolderOptions.propTypes = {
  labelledBy: PropTypes.string.isRequired,
  options: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      text: PropTypes.string.isRequired,
      hint: PropTypes.string.isRequired,
      items: FolderTree.propTypes.items,
    })
  ).isRequired,
  selected: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
}
