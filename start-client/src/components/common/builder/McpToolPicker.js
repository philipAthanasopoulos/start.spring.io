import PropTypes from 'prop-types'
import React, { useContext } from 'react'

import { InitializrContext } from '../../reducer/Initializr'
import { getOperations, hasTools, operations } from './mcpTools'

function ToolBox({ id, label, checked, isPartly, onChange }) {
  return (
    <label className='checkbox-label' htmlFor={id}>
      <input
        type='checkbox'
        id={id}
        className='input-checkbox'
        aria-label={label}
        checked={checked}
        ref={input => {
          // It can only be set from here.
          if (input) Object.assign(input, { indeterminate: isPartly })
        }}
        onChange={onChange}
      />
    </label>
  )
}

ToolBox.defaultProps = { isPartly: false }

ToolBox.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  checked: PropTypes.bool.isRequired,
  isPartly: PropTypes.bool,
  onChange: PropTypes.func.isRequired,
}

// Which entities an assistant gets to see, and what it can do with them. The
// example shows one of them, which follows what is chosen here.
export default function McpToolPicker({ entities, shown, onShow }) {
  const { dispatch } = useContext(InitializrContext)
  const choose = (index, value, operation) => {
    dispatch({
      type: 'UPDATE_DOMAIN_CLASS',
      payload: { index, field: 'mcpOperations', value },
    })
    onShow(index, operation)
  }

  return (
    <table className='mcp-picker'>
      <caption>
        What can assistants do?
        {entities.some(({ entity }) => hasTools(entity)) && (
          <span>Select a name to see its tools in the example.</span>
        )}
      </caption>
      <thead>
        <tr>
          <th scope='col'>Entity</th>
          {operations.map(({ key, text }) => (
            <th key={key} scope='col'>
              {text}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {entities.map(({ entity, index }) => {
          const { className } = entity
          const chosen = getOperations(entity)
          const isAll = chosen.length === operations.length
          return (
            <tr key={index}>
              <th scope='row'>
                <div>
                  <ToolBox
                    id={`mcp-${index}`}
                    label={`${className}: all tools`}
                    checked={isAll}
                    isPartly={!isAll && chosen.length > 0}
                    onChange={() =>
                      choose(
                        index,
                        isAll ? [] : operations.map(({ key }) => key)
                      )
                    }
                  />
                  <button
                    type='button'
                    aria-pressed={index === shown}
                    disabled={!hasTools(entity)}
                    onClick={() => onShow(index)}
                  >
                    {className}
                  </button>
                </div>
              </th>
              {operations.map(({ key, text }) => (
                <td key={key}>
                  <ToolBox
                    id={`mcp-${index}-${key}`}
                    label={`${className}: ${text}`}
                    checked={chosen.includes(key)}
                    onChange={({ target }) =>
                      target.checked
                        ? choose(index, [...chosen, key], key)
                        : choose(
                            index,
                            chosen.filter(other => other !== key)
                          )
                    }
                  />
                </td>
              ))}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

McpToolPicker.propTypes = {
  // With their place in the list of all entities
  entities: PropTypes.arrayOf(
    PropTypes.shape({
      entity: PropTypes.shape({ className: PropTypes.string }).isRequired,
      index: PropTypes.number.isRequired,
    })
  ).isRequired,
  // The place of the one in the example
  shown: PropTypes.number.isRequired,
  // Gets that place, and the tool to use if another one is wanted.
  onShow: PropTypes.func.isRequired,
}
