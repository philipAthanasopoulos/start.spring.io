import PropTypes from 'prop-types'
import React from 'react'

function Control({ text, action, children }) {
  return (
    <div className='page'>
      <div className='page-title'>
        <h2>{text}</h2>
        {action}
      </div>
      {children}
    </div>
  )
}

Control.defaultProps = {
  action: null,
  children: null,
}

Control.propTypes = {
  action: PropTypes.node,
  children: PropTypes.node,
  text: PropTypes.string.isRequired,
}

export default Control
