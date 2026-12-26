import PropTypes from 'prop-types'
import React, { useEffect, useRef } from 'react'

import { Button } from '../form'

// Asks before something is lost. Render it to open it. Escape keeps things.
export default function ConfirmDialog({
  title,
  text,
  children,
  action,
  cancel,
  isDanger,
  onConfirm,
  onClose,
}) {
  const dialog = useRef(null)
  const first = useRef(null)

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
    first.current.focus()
  }, [])

  return (
    <dialog
      ref={dialog}
      className='confirm'
      aria-labelledby='confirm-title'
      aria-describedby='confirm-text'
      onClose={onClose}
    >
      <h2 id='confirm-title'>{title}</h2>
      <p id='confirm-text'>{text}</p>
      {children}
      <div className='confirm-actions'>
        <Button
          id='confirm-action'
          className={isDanger ? 'danger' : ''}
          variant={isDanger ? '' : 'primary'}
          refButton={isDanger ? null : first}
          onClick={() => {
            dialog.current.close()
            onConfirm()
          }}
        >
          {action}
        </Button>
        <Button
          id='confirm-keep'
          refButton={isDanger ? first : null}
          onClick={() => dialog.current.close()}
        >
          {cancel}
        </Button>
      </div>
    </dialog>
  )
}

ConfirmDialog.defaultProps = {
  children: null,
  cancel: 'Keep it',
  isDanger: true,
}

ConfirmDialog.propTypes = {
  title: PropTypes.string.isRequired,
  text: PropTypes.string.isRequired,
  children: PropTypes.node,
  action: PropTypes.string.isRequired,
  cancel: PropTypes.string,
  isDanger: PropTypes.bool,
  onConfirm: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
}
