import PropTypes from 'prop-types'
import React from 'react'

// A name in the class box, with what is wrong with it below.
export default function NameInput({
  id,
  label,
  value,
  placeholder,
  problem,
  onChange,
  onEnter,
}) {
  return (
    <>
      <input
        type='text'
        id={id}
        className='input'
        aria-label={label}
        aria-invalid={!!problem}
        aria-describedby={problem ? `${id}-problem` : undefined}
        placeholder={placeholder}
        autoComplete='off'
        autoCapitalize='off'
        spellCheck='false'
        value={value}
        onChange={onChange}
        onKeyDown={event => {
          if (event.key !== 'Enter' || event.ctrlKey || event.metaKey) return
          // It would generate the project.
          event.preventDefault()
          if (!event.nativeEvent.isComposing) onEnter()
        }}
      />
      {problem && (
        <p id={`${id}-problem`} className='problem'>
          {problem}
        </p>
      )}
    </>
  )
}

NameInput.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  placeholder: PropTypes.string.isRequired,
  problem: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  onEnter: PropTypes.func.isRequired,
}
