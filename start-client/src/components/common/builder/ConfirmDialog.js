import PropTypes from 'prop-types'
import React, { useEffect, useRef } from 'react'

import { Button } from '../form'

// Asks before something is lost. Render it to open it. Escape keeps things.
export default function ConfirmDialog({
  title,
  text,
  action,
  onConfirm,
  onClose,
}) {
  const dialog = useRef(null)
  const keep = useRef(null)

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
    keep.current.focus()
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
      <div className='confirm-actions'>
        <Button
          id='confirm-action'
          className='danger'
          onClick={() => {
            dialog.current.close()
            onConfirm()
          }}
        >
          {action}
        </Button>
        <Button
          id='confirm-keep'
          refButton={keep}
          onClick={() => dialog.current.close()}
        >
          Keep it
        </Button>
      </div>
    </dialog>
  )
}

ConfirmDialog.propTypes = {
  title: PropTypes.string.isRequired,
  text: PropTypes.string.isRequired,
  action: PropTypes.string.isRequired,
  onConfirm: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
}
