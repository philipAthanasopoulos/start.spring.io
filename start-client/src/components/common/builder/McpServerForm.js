import React, { useContext, useState } from 'react'
import get from 'lodash/get'
import { VscMcp } from 'react-icons/vsc'

import Control from './Control'
import McpPreview from './McpPreview'
import McpToolPicker from './McpToolPicker'
import MarkedCode from '../layout/MarkedCode'
import Toggle from '../form/Toggle'
import { AppContext } from '../../reducer/App'
import { CopyButton } from './ConnectionPreview'
import { InitializrContext } from '../../reducer/Initializr'
import { hasController } from './controllers'
import { getNamedFields, getOperations, hasTools, mcpServer } from './mcpTools'

const example = {
  index: -1,
  entity: {
    className: 'Book',
    fields: [
      { fieldName: 'id', classType: 'java.lang.Long' },
      { fieldName: 'title', classType: 'java.lang.String' },
      { fieldName: 'price', classType: 'java.math.BigDecimal' },
      { fieldName: 'publishedOn', classType: 'java.time.LocalDate' },
    ],
    generateRestController: true,
  },
}

function McpServerForm() {
  const { values, dispatch } = useContext(InitializrContext)
  const { dispatch: dispatchApp } = useContext(AppContext)
  const isIncluded = get(values, 'dependencies', []).includes(mcpServer)
  // With their place in the list of all entities
  const named = get(values, 'domainClassDescriptions', [])
    .map((entity, index) => ({ entity, index }))
    .filter(
      ({ entity }) => entity.className && getNamedFields(entity).length > 0
    )
  const isReady = named.some(({ entity }) => hasController(entity))
  const usable = named.filter(({ entity }) => hasTools(entity))

  const [picked, setPicked] = useState(0)
  const [current, setCurrent] = useState('GET_ALL')
  // The one that was picked can lose its tools.
  const shown =
    usable.find(({ index }) => index === picked) || usable[0] || example
  const chosen = getOperations(shown.entity)
  // The chat goes on with the next entity, and after the last with the first.
  const next =
    usable.length > 1
      ? usable[(usable.indexOf(shown) + 1) % usable.length]
      : undefined

  const openEntities = () =>
    dispatchApp({ type: 'SET_TAB', payload: 'entities' })
  const command = `claude mcp add --transport http «${
    get(values, 'meta.artifact') || 'demo'
  }» http://localhost:8000/mcp`

  return (
    <Control
      text='MCP server'
      action={
        // The input is in the toggle.
        // eslint-disable-next-line jsx-a11y/label-has-associated-control
        <label className='mcp-include'>
          <span id='mcp-include'>Add to my project</span>
          <Toggle
            labelledBy='mcp-include'
            checked={isIncluded}
            onChange={isOn =>
              dispatch({
                type: isOn ? 'ADD_DEPENDENCY' : 'REMOVE_DEPENDENCY',
                payload: { id: mcpServer },
              })
            }
            Icon={VscMcp}
          />
        </label>
      }
    >
      <div className='project'>
        <div className='mcp-choices'>
          <p className='page-note'>
            Claude, Copilot and others work with your data from the first start.
          </p>
          {isReady ? (
            <McpToolPicker
              entities={named}
              picked={picked}
              disabled={!isIncluded}
              onShow={(index, operation = current) => {
                setPicked(index)
                setCurrent(operation)
              }}
              onEntities={openEntities}
            />
          ) : (
            <p className='page-note'>
              Book is only an example. For your own tools, give an entity a
              controller under{' '}
              <button
                type='button'
                className='text-link'
                onClick={openEntities}
              >
                Entities
              </button>
              .
            </p>
          )}
          {isReady && usable.length === 0 && (
            <p className='page-note'>
              No tools are chosen, so assistants can’t do anything. Book is only
              an example.
            </p>
          )}
          {isIncluded && usable.length > 0 && usable.length < named.length && (
            <p className='page-note'>
              Entities without tools can still show up in records that link to
              them.
            </p>
          )}
        </div>
        <aside className='project-preview is-needed mcp-preview'>
          <McpPreview
            key={`${shown.index}-${chosen}`}
            entity={shown.entity}
            chatNumber={Math.max(0, shown.index)}
            first={Math.max(0, chosen.indexOf(current))}
            onAsk={setCurrent}
            onEnd={
              next &&
              (() => {
                setPicked(next.index)
                setCurrent(getOperations(next.entity)[0])
              })
            }
          />
          {isIncluded && isReady && (
            <section>
              <h3>Connect Claude Code</h3>
              <p>
                Start your project, then run this. <b>There is no login</b>, so
                protect it before you go online.
              </p>
              <MarkedCode>{command}</MarkedCode>
              <CopyButton text={command.replace(/[«»]/g, '')} />
            </section>
          )}
        </aside>
      </div>
    </Control>
  )
}

export default McpServerForm
