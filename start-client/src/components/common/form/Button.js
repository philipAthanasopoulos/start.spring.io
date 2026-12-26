import PropTypes from 'prop-types'
import React from 'react'

function Button({
  id,
  title,
  onClick,
  children,
  variant,
  hotkey,
  refButton,
  disabled,
  className,
}) {
  return (
    <button
      className={`button ${variant === 'primary' ? 'primary' : ''} ${
        className || ''
      }`}
      type='button'
      ref={refButton}
      id={id}
      title={title}
      disabled={disabled}
      onClick={event => {
        if (onClick) {
          onClick(event)
        }
      }}
    >
      <span className='button-content' tabIndex='-1'>
        <span>{children}</span>
        {hotkey && <span className='secondary desktop-only'>{hotkey}</span>}
      </span>
    </button>
  )
}

Button.defaultProps = {
  title: undefined,
  onClick: null,
  children: null,
  variant: '',
  hotkey: '',
  refButton: null,
  disabled: false,
  className: '',
}

Button.propTypes = {
  id: PropTypes.string.isRequired,
  title: PropTypes.string,
  variant: PropTypes.string,
  hotkey: PropTypes.string,
  onClick: PropTypes.func,
  children: PropTypes.node,
  disabled: PropTypes.bool,
  className: PropTypes.string,
  refButton: PropTypes.oneOfType([
    PropTypes.func,
    PropTypes.shape({ current: PropTypes.instanceOf(Element) }),
  ]),
}

export default Button
