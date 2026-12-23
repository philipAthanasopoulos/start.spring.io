import PropTypes from 'prop-types'
import React from 'react'

import { Radio } from '../form'

function FieldRadio({ id, text, value, onChange, disabled, error, options }) {
  return (
    <div className='control control-inline'>
      <span id={id} className='field-label'>
        {text}
      </span>
      <Radio
        labelledBy={id}
        error={error}
        disabled={disabled}
        selected={value}
        options={options}
        onChange={onChange}
      />
    </div>
  )
}

FieldRadio.defaultProps = {
  disabled: false,
  error: '',
  options: [],
}

FieldRadio.propTypes = {
  id: PropTypes.string.isRequired,
  text: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  error: PropTypes.string,
  options: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string,
      text: PropTypes.string,
      icon: PropTypes.node,
    })
  ),
}

export default FieldRadio
