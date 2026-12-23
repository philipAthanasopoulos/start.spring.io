import PropTypes from 'prop-types'
import React from 'react'

// Choices with a logo. Without `onChange` they are only shown, for later.
function BoxOptions({ options, selected, onChange, labelledBy }) {
  return (
    <div className='box-options' role='radiogroup' aria-labelledby={labelledBy}>
      {options.map(({ key, text, Icon, color }) => {
        const id = `${labelledBy}-${key}`
        return (
          <label key={key} htmlFor={id} className='radio box-option'>
            <input
              id={id}
              type='radio'
              name={labelledBy}
              value={key}
              checked={!!onChange && selected === key}
              disabled={!onChange}
              onChange={() => onChange(key)}
            />
            <span className='radio-content'>
              <Icon size={24} color={color} />
              {text}
            </span>
          </label>
        )
      })}
    </div>
  )
}

BoxOptions.defaultProps = {
  selected: null,
  onChange: null,
}

BoxOptions.propTypes = {
  options: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      text: PropTypes.string.isRequired,
      Icon: PropTypes.elementType.isRequired,
      color: PropTypes.string,
    })
  ).isRequired,
  selected: PropTypes.string,
  onChange: PropTypes.func,
  labelledBy: PropTypes.string.isRequired,
}

export default BoxOptions
