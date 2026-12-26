import PropTypes from 'prop-types'
import React from 'react'

// Boxes of which more than one can be on. One that has to stay on is disabled.
export default function Chips({
  labelledBy,
  options,
  chosen,
  onChange,
  problemId,
  className,
}) {
  return (
    <div className={className} role='group' aria-labelledby={labelledBy}>
      {options.map(({ key, text, Icon, disabled, hint }) => {
        const id = `${labelledBy}-${key}`
        return (
          <label key={key} htmlFor={id} className='radio' title={hint}>
            <input
              type='checkbox'
              id={id}
              checked={chosen.includes(key)}
              disabled={disabled}
              aria-invalid={!!problemId}
              aria-describedby={problemId}
              onChange={({ target }) => onChange(key, target.checked)}
            />
            <span className='radio-content'>
              {Icon && <Icon size={18} />}
              {text}
            </span>
          </label>
        )
      })}
    </div>
  )
}

Chips.defaultProps = { problemId: undefined, className: 'chips' }

Chips.propTypes = {
  labelledBy: PropTypes.string.isRequired,
  options: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      text: PropTypes.string.isRequired,
      Icon: PropTypes.elementType,
      disabled: PropTypes.bool,
      hint: PropTypes.string,
    })
  ).isRequired,
  chosen: PropTypes.arrayOf(PropTypes.string).isRequired,
  // Gets the key, and whether it is on now.
  onChange: PropTypes.func.isRequired,
  // Where it says what is wrong with them, if anything is
  problemId: PropTypes.string,
  className: PropTypes.string,
}
