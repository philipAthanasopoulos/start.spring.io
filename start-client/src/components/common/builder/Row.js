import PropTypes from 'prop-types'
import React from 'react'

// A setting, or a group of them, beside its name
export default function Row({ id, text, note, isGroup, children }) {
  const Name = isGroup ? 'h3' : 'span'
  return (
    <div className={`control-inline ${isGroup ? 'form-group' : ''}`}>
      <Name id={id} className='field-label'>
        {text}
      </Name>
      <div className='form-options'>
        {children}
        {note && <p className='page-note'>{note}</p>}
      </div>
    </div>
  )
}

Row.defaultProps = { note: '', isGroup: false }

Row.propTypes = {
  id: PropTypes.string.isRequired,
  text: PropTypes.string.isRequired,
  note: PropTypes.string,
  isGroup: PropTypes.bool,
  children: PropTypes.node.isRequired,
}
