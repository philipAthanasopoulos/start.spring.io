import PropTypes from 'prop-types'
import React from 'react'

// On or off. The circle shows the icon while it is on.
function Toggle({ labelledBy, checked, disabled, onChange, Icon }) {
  return (
    <span className='toggle'>
      <input
        type='checkbox'
        role='switch'
        aria-labelledby={labelledBy}
        checked={checked}
        disabled={disabled}
        onChange={event => onChange(event.target.checked)}
      />
      <span className='toggle-track'>
        <span className='toggle-circle'>
          <Icon size={18} />
        </span>
      </span>
    </span>
  )
}

Toggle.defaultProps = {
  disabled: false,
}

Toggle.propTypes = {
  labelledBy: PropTypes.string.isRequired,
  checked: PropTypes.bool.isRequired,
  disabled: PropTypes.bool,
  onChange: PropTypes.func.isRequired,
  Icon: PropTypes.elementType.isRequired,
}

export default Toggle
