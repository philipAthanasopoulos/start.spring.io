import React, { useContext, useState } from 'react'
import get from 'lodash/get'

import Control from './Control'
import McpStage from './McpStage'
import McpToolPicker from './McpToolPicker'
import MarkedCode from '../layout/MarkedCode'
import { AppContext } from '../../reducer/App'
import { CopyButton } from './ConnectionPreview'
import { InitializrContext } from '../../reducer/Initializr'
import { Radio } from '../form'
import {
  getNamedFields,
  getOperations,
  hasController,
  hasTools,
  mcpServer,
} from './mcpTools'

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

const listNames = entities =>
  new Intl.ListFormat('en-GB').format(
    entities.map(({ entity }) => entity.className)
  )

function McpServerForm() {
  const { values, dispatch } = useContext(InitializrContext)
  const { dispatch: dispatchApp } = useContext(AppContext)
  const isIncluded = get(values, 'dependencies', []).includes(mcpServer)
  // With their place in the list of all entities
  const named = get(values, 'domainClassDescriptions', [])
    .map((entity, index) => ({
      // The tools are only chosen for a server that is there.
      entity: isIncluded ? entity : { ...entity, mcpOperations: undefined },
      index,
    }))
    .filter(
      ({ entity }) => entity.className && getNamedFields(entity).length > 0
    )
  const ready = named.filter(({ entity }) => hasController(entity))
  const others = named.filter(({ entity }) => !hasController(entity))
  const usable = ready.filter(({ entity }) => hasTools(entity))

  const [picked, setPicked] = useState(0)
  const [current, setCurrent] = useState('GET_ALL')
  // The one that was picked can lose its tools.
  const shown =
    usable.find(({ index }) => index === picked) || usable[0] || example
  const chosen = getOperations(shown.entity)

  const toEntities = (
    <button
      type='button'
      className='text-link'
      onClick={() => dispatchApp({ type: 'SET_TAB', payload: 'entities' })}
    >
      Entities
    </button>
  )
  const notes = (
    <div className='mcp-notes'>
      {ready.length === 0 && (
        <p className='page-note'>
          Your project has no tools yet. Give an entity a REST or web
          controller, under {toEntities}.
        </p>
      )}
      {ready.length > 0 && usable.length === 0 && (
        <p className='page-note'>
          No tools are chosen, so an assistant can’t do anything yet.
        </p>
      )}
      {ready.length > 0 && others.length > 0 && (
        <p className='page-note'>
          {listNames(others)}{' '}
          {others.length > 1
            ? 'have no tools. They need'
            : 'has no tools. It needs'}{' '}
          a REST or web controller, which you turn on under {toEntities}.
        </p>
      )}
      {isIncluded && usable.length > 0 && usable.length < named.length && (
        <p className='page-note'>
          An entity without tools can still show up inside the records that link
          to it.
        </p>
      )}
      {shown === example && (
        <p className='page-note'>
          The example below is not part of your project.
        </p>
      )}
    </div>
  )
  const stage = (
    <McpStage
      key={`${shown.index}-${chosen}`}
      entity={shown.entity}
      chatNumber={Math.max(0, shown.index)}
      first={Math.max(0, chosen.indexOf(current))}
      onAsk={index => setCurrent(chosen[index])}
    />
  )
  const command = `claude mcp add --transport http «${
    get(values, 'meta.artifact') || 'demo'
  }» http://localhost:8000/mcp`

  return (
    <Control
      text='MCP server'
      action={
        <label
          className='checkbox-label mcp-include'
          htmlFor='include-mcp-server'
        >
          <input
            type='checkbox'
            id='include-mcp-server'
            className='input-checkbox'
            checked={isIncluded}
            onChange={({ target }) =>
              dispatch({
                type: target.checked ? 'ADD_DEPENDENCY' : 'REMOVE_DEPENDENCY',
                payload: { id: mcpServer },
              })
            }
          />
          Add to my project
        </label>
      }
    >
      <p className='page-note mcp-intro'>
        With an MCP server, assistants like Claude and Copilot can work with the
        data in your project. Choose a tool to see how.
      </p>
      {isIncluded ? (
        <div className='project'>
          <div>
            {ready.length > 0 && (
              <McpToolPicker
                entities={ready}
                shown={shown.index}
                onShow={(index, operation = current) => {
                  setPicked(index)
                  setCurrent(operation)
                }}
              />
            )}
            {notes}
          </div>
          {stage}
          {ready.length > 0 && (
            <aside className='project-preview is-needed'>
              <section>
                <h3>Connect an assistant</h3>
                <p>Start your project, then run this for Claude Code.</p>
                <MarkedCode>{command}</MarkedCode>
                <CopyButton text={command.replace(/[«»]/g, '')} />
              </section>
              <section>
                <h3>There is no login</h3>
                <p>
                  Everyone who can reach this address can use these tools on
                  your data, so protect it before you put the project online.
                </p>
              </section>
            </aside>
          )}
        </div>
      ) : (
        <>
          {usable.length > 1 && (
            <div className='control control-inline mcp-entities'>
              <span className='field-label' id='mcp-entity'>
                Entity
              </span>
              <Radio
                labelledBy='mcp-entity'
                options={usable.map(({ entity, index }) => ({
                  key: `${index}`,
                  text: entity.className,
                }))}
                selected={`${shown.index}`}
                onChange={key => setPicked(+key)}
              />
            </div>
          )}
          {notes}
          {stage}
        </>
      )}
    </Control>
  )
}

export default McpServerForm
