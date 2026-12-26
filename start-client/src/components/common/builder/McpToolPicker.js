import PropTypes from 'prop-types'
import React, { useContext, useState } from 'react'
import get from 'lodash/get'

import Radio from '../form/Radio'
import Row from './Row'
import { InitializrContext } from '../../reducer/Initializr'
import { hasController, listNames } from './controllers'
import {
  describeTools,
  getOperations,
  isToolsMixed,
  operations,
} from './mcpTools'

const scopes = [
  { key: 'ALL', text: 'All entities' },
  { key: 'EACH', text: 'Each entity' },
]

// A box with an icon for every tool. More than one can be on.
function ToolBoxes({ id, chosen, onChange }) {
  return (
    <div className='mcp-boxes' role='group' aria-labelledby={id}>
      {operations.map(({ key, text, Icon }) => (
        <label key={key} htmlFor={`${id}-${key}`} className='radio'>
          <input
            type='checkbox'
            id={`${id}-${key}`}
            checked={chosen.includes(key)}
            onChange={({ target }) => onChange(key, target.checked)}
          />
          <span className='radio-content'>
            <Icon size={18} />
            {text}
          </span>
        </label>
      ))}
    </div>
  )
}

ToolBoxes.propTypes = {
  id: PropTypes.string.isRequired,
  chosen: PropTypes.arrayOf(PropTypes.string).isRequired,
  onChange: PropTypes.func.isRequired,
}

// What an assistant can do with the entities: the same with all of them, or
// something else with each. The chat follows what is chosen here.
export default function McpToolPicker({
  entities,
  picked,
  disabled,
  onShow,
  onEntities,
}) {
  const { values, dispatch } = useContext(InitializrContext)
  const all = get(values, 'domainClassDescriptions', [])
  const isMixed = isToolsMixed(all)
  const [isEach, setIsEach] = useState(false)
  const scope = isMixed || isEach ? 'EACH' : 'ALL'
  // What they all have, so that no entity gets a tool that it did not have.
  const shared = operations
    .map(({ key }) => key)
    .filter(key => all.every(entity => getOperations(entity).includes(key)))

  const setForAll = mcpOperations =>
    dispatch({
      type: 'UPDATE',
      payload: {
        domainClassDescriptions: all.map(entity => ({
          ...entity,
          mcpOperations,
        })),
      },
    })
  const toggle = (chosen, key, isOn) =>
    isOn ? [...chosen, key] : chosen.filter(other => other !== key)

  const ready = entities.filter(({ entity }) => hasController(entity))
  const others = entities.filter(({ entity }) => !hasController(entity))
  const open = (ready.find(({ index }) => index === picked) || ready[0]).index

  return (
    <fieldset className='mcp-picker' disabled={disabled}>
      <Row id='mcp-scope' text='Choose for'>
        <Radio
          labelledBy='mcp-scope'
          options={scopes}
          selected={scope}
          onChange={key => {
            setIsEach(key === 'EACH')
            if (key === 'ALL' && isMixed) setForAll(shared)
          }}
        />
      </Row>
      {scope === 'ALL' ? (
        <Row id='mcp-tools' text='Tools'>
          <ToolBoxes
            id='mcp-tools'
            chosen={shared}
            onChange={(key, isOn) => {
              setForAll(toggle(shared, key, isOn))
              onShow(picked, isOn ? key : undefined)
            }}
          />
          {others.length > 0 && (
            <p className='page-note'>
              {listNames(others.map(({ entity }) => entity.className))}{' '}
              {others.length > 1 ? 'need' : 'needs'} a controller, under{' '}
              <button type='button' className='text-link' onClick={onEntities}>
                Entities
              </button>
              .
            </p>
          )}
        </Row>
      ) : (
        <ul className='mcp-entities'>
          {entities.map(({ entity, index }) => {
            const name = <span id={`mcp-${index}`}>{entity.className}</span>
            if (!hasController(entity)) {
              return (
                <li key={index}>
                  <div className='mcp-entity'>
                    {name}
                    <button
                      type='button'
                      className='text-link'
                      onClick={onEntities}
                    >
                      Needs a controller
                    </button>
                  </div>
                </li>
              )
            }
            return (
              <li key={index}>
                <button
                  type='button'
                  className='mcp-entity'
                  aria-expanded={index === open}
                  onClick={() => onShow(index)}
                >
                  {name}
                  <small>{describeTools(entity)}</small>
                </button>
                {index === open && (
                  <ToolBoxes
                    id={`mcp-${index}`}
                    chosen={getOperations(entity)}
                    onChange={(key, isOn) => {
                      dispatch({
                        type: 'UPDATE_DOMAIN_CLASS',
                        payload: {
                          index,
                          field: 'mcpOperations',
                          value: toggle(getOperations(entity), key, isOn),
                        },
                      })
                      onShow(index, isOn ? key : undefined)
                    }}
                  />
                )}
              </li>
            )
          })}
        </ul>
      )}
    </fieldset>
  )
}

McpToolPicker.propTypes = {
  // With their place in the list of all entities. One has a controller.
  entities: PropTypes.arrayOf(
    PropTypes.shape({
      entity: PropTypes.shape({ className: PropTypes.string }).isRequired,
      index: PropTypes.number.isRequired,
    })
  ).isRequired,
  // The place of the one that was chosen last
  picked: PropTypes.number.isRequired,
  // The tools are only chosen for a server that is there.
  disabled: PropTypes.bool.isRequired,
  // Gets that place, and the tool to use if another one is wanted.
  onShow: PropTypes.func.isRequired,
  onEntities: PropTypes.func.isRequired,
}
