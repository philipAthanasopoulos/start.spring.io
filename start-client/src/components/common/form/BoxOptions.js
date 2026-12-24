import PropTypes from 'prop-types'
import React from 'react'

// Choices with a logo. The `hint` tells why one is disabled.
function BoxOptions({ options, selected, onChange, labelledBy }) {
  return (
    <div className='box-options' role='radiogroup' aria-labelledby={labelledBy}>
      {options.map(({ key, text, Icon, color, disabled, hint }) => {
        const id = `${labelledBy}-${key}`
        return (
          <label key={key} htmlFor={id} className='radio box-option'>
            <input
              id={id}
              type='radio'
              name={labelledBy}
              value={key}
              checked={selected === key}
              disabled={disabled}
              onChange={() => onChange(key)}
            />
            <span className='radio-content'>
              <Icon size={24} color={color} />
              {text}
              {hint && <small>{hint}</small>}
            </span>
          </label>
        )
      })}
    </div>
  )
}

BoxOptions.defaultProps = {
  selected: null,
}

BoxOptions.propTypes = {
  options: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      text: PropTypes.string.isRequired,
      Icon: PropTypes.elementType.isRequired,
      color: PropTypes.string,
      disabled: PropTypes.bool,
      hint: PropTypes.string,
    })
  ).isRequired,
  selected: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  labelledBy: PropTypes.string.isRequired,
}

export default BoxOptions
