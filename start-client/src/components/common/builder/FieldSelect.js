import PropTypes from 'prop-types'
import React from 'react'

export default function FieldSelect({
  id,
  text,
  value,
  options,
  Icon,
  color,
  problem,
  onChange,
}) {
  const isOffered = options.some(({ key }) => key === value)
  return (
    <div className='field'>
      <label htmlFor={id}>{text}</label>
      <div className='field-select'>
        <Icon size={20} color={color} />
        <select
          id={id}
          value={isOffered ? value : ''}
          aria-invalid={!!problem}
          aria-describedby={problem ? `${id}-problem` : undefined}
          onChange={event => onChange(event.target.value)}
        >
          {/* A shared link can ask for something that is not offered. */}
          {!isOffered && (
            <option value='' disabled>
              {value || 'Choose one'}
            </option>
          )}
          {options.map(({ key, text: name }) => (
            <option key={key} value={key}>
              {/* '4.2.2 (SNAPSHOT)' reads as '4.2.2 snapshot'. */}
              {name.replace(/\((.+)\)$/, (_, note) => note.toLowerCase())}
            </option>
          ))}
        </select>
      </div>
      {problem && (
        <p id={`${id}-problem`} className='problem'>
          {problem}
        </p>
      )}
    </div>
  )
}

FieldSelect.defaultProps = {
  value: '',
  options: [],
  color: undefined,
  problem: '',
}

FieldSelect.propTypes = {
  id: PropTypes.string.isRequired,
  text: PropTypes.string.isRequired,
  value: PropTypes.string,
  options: PropTypes.arrayOf(
    PropTypes.shape({ key: PropTypes.string, text: PropTypes.string })
  ),
  Icon: PropTypes.elementType.isRequired,
  color: PropTypes.string,
  problem: PropTypes.string,
  onChange: PropTypes.func.isRequired,
}
