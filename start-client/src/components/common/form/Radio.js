import PropTypes from 'prop-types'
import React from 'react'

function Radio({ onChange, options, error, selected, disabled, labelledBy }) {
  return (
    <div className='group-radio' role='radiogroup' aria-labelledby={labelledBy}>
      {options.map(({ key, text, Icon, color, disabled: isLater }) => {
        // '4.2.2 (SNAPSHOT)' reads as '4.2.2 snapshot'.
        const [, name, note] = text.match(/^(.*?)(?: \((.+)\))?$/)
        const id = `${labelledBy}-${key}`
        return (
          <label key={key} htmlFor={id} className='radio'>
            <input
              id={id}
              type='radio'
              name={labelledBy}
              value={key}
              checked={!error && selected === key}
              disabled={disabled || isLater}
              onChange={() => onChange(key)}
            />
            <span className='radio-content'>
              {Icon && <Icon size={18} color={color} />}
              {name}
              {note && <small>{note.toLowerCase()}</small>}
            </span>
          </label>
        )
      })}
      {error && (
        <span className='radio err'>
          <span className='radio-content'>{error}</span>
        </span>
      )}
    </div>
  )
}

Radio.defaultProps = {
  selected: '',
  error: null,
  onChange: () => {},
  disabled: false,
  labelledBy: undefined,
  options: [],
}

Radio.propTypes = {
  selected: PropTypes.string,
  error: PropTypes.string,
  options: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      text: PropTypes.string.isRequired,
      Icon: PropTypes.elementType,
      color: PropTypes.string,
      disabled: PropTypes.bool,
    })
  ),
  onChange: PropTypes.func,
  disabled: PropTypes.bool,
  labelledBy: PropTypes.string,
}

export default Radio
