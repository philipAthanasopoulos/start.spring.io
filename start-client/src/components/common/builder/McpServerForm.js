import React, { useContext, useState } from 'react'
import get from 'lodash/get'

import Control from './Control'
import McpStage from './McpStage'
import { InitializrContext } from '../../reducer/Initializr'
import { Radio } from '../form'
import { getNamedFields, hasTools } from './mcpTools'

const example = {
  className: 'Book',
  fields: [
    { fieldName: 'id', classType: 'java.lang.Long' },
    { fieldName: 'title', classType: 'java.lang.String' },
    { fieldName: 'price', classType: 'java.math.BigDecimal' },
    { fieldName: 'publishedOn', classType: 'java.time.LocalDate' },
  ],
  generateRestController: true,
}

function McpServerForm() {
  const { values } = useContext(InitializrContext)
  const own = get(values, 'domainClassDescriptions', []).filter(
    entity => entity.className && getNamedFields(entity).length
  )
  const entities = own.some(hasTools) ? own : [example, ...own]

  const [picked, setPicked] = useState(entities.findIndex(hasTools))
  const [current, setCurrent] = useState(0)

  return (
    <Control
      text='MCP server'
      action={<span className='page-note'>Coming soon</span>}
    >
      <p className='page-note mcp-note'>
        Assistants like Claude and Copilot will be able to work with the data in
        your project. Choose a tool to see how.
      </p>
      <div className='control control-inline mcp-entities'>
        <span className='field-label' id='mcp-entity'>
          Entity
        </span>
        <Radio
          labelledBy='mcp-entity'
          options={entities.map((option, i) => ({
            key: `${i}`,
            text:
              option === example
                ? `${option.className} (example)`
                : option.className,
            disabled: !hasTools(option),
          }))}
          selected={`${picked}`}
          onChange={key => setPicked(+key)}
        />
      </div>

      {!entities.every(hasTools) && (
        <p className='page-note mcp-note'>
          The dashed ones have no tools yet. They need a REST or web controller,
          which you turn on under Entities.
        </p>
      )}

      <McpStage
        key={picked}
        entity={entities[picked]}
        chatNumber={picked}
        first={current}
        onAsk={setCurrent}
      />
    </Control>
  )
}

export default McpServerForm
