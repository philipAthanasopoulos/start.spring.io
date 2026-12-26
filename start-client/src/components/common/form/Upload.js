import PropTypes from 'prop-types'
import React, { useRef } from 'react'
import { BiUpload } from 'react-icons/bi'

import Button from './Button'

// Hands over a file from the computer
export default function Upload({
  id,
  label,
  accept,
  title,
  disabled,
  children,
  onFile,
}) {
  const input = useRef(null)
  return (
    <>
      <input
        ref={input}
        type='file'
        accept={accept}
        aria-label={label}
        hidden
        onChange={event => {
          const [file] = event.target.files
          // Without this, the same file can't be chosen again.
          input.current.value = ''
          if (file) onFile(file)
        }}
      />
      <Button
        id={id}
        className='upload'
        title={title}
        disabled={disabled}
        onClick={() => input.current.click()}
      >
        <BiUpload />
        <span>{children}</span>
      </Button>
    </>
  )
}

Upload.defaultProps = {
  title: undefined,
  disabled: false,
}

Upload.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  accept: PropTypes.string.isRequired,
  title: PropTypes.string,
  disabled: PropTypes.bool,
  children: PropTypes.string.isRequired,
  onFile: PropTypes.func.isRequired,
}
