import PropTypes from 'prop-types'
import React, { useLayoutEffect, useRef } from 'react'

import useWindowsUtils from '../../utils/WindowsUtils'
import { Button } from '../form'
import { CopyButton } from '../builder/ConnectionPreview'

function ShareDialog({ shareUrl, onClose }) {
  const dialog = useRef(null)
  const input = useRef(null)
  const { origin } = useWindowsUtils()
  const link = `${origin}/#/app?${shareUrl}`

  useLayoutEffect(() => {
    const { current } = dialog
    // A click beside it closes it, too.
    current.setAttribute('closedby', 'any')
    current.showModal()
    input.current.focus()
    // Gives the focus back, also when the page closes it.
    return () => current.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className='confirm share'
      aria-labelledby='share-title'
      aria-describedby='share-text'
      onClose={event => {
        // In development React closes it and opens it again.
        if (!event.target.open) onClose()
      }}
    >
      <h2 id='share-title'>Share your setup</h2>
      <p id='share-text'>
        Whoever opens this link starts with your project settings and
        dependencies. Your entities stay here, and so do the choices for layers,
        database version, locking and cloud.
      </p>
      <div className='share-link'>
        <input
          ref={input}
          id='input-share'
          className='input'
          aria-label='Link'
          readOnly
          value={link}
          onFocus={event => event.target.select()}
        />
        <CopyButton text={link} />
      </div>
      <Button
        id='share-close'
        onClick={() => dialog.current.close()}
        hotkey='Esc'
      >
        Close
      </Button>
    </dialog>
  )
}

ShareDialog.propTypes = {
  shareUrl: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
}

export default function Share({ open, shareUrl, onClose }) {
  return open ? <ShareDialog shareUrl={shareUrl} onClose={onClose} /> : null
}

Share.propTypes = {
  shareUrl: PropTypes.string.isRequired,
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
}
