import PropTypes from 'prop-types'
import React, { useContext, useEffect, useState } from 'react'

import McpChat from './McpChat'
import getTools from './mcpTools'
import { InitializrContext } from '../../reducer/Initializr'
import { isStill } from '../../utils/Rows'

// A chat that uses the tools of an entity. For another entity or other tools,
// give it another key.
export default function McpPreview({
  entity,
  chatNumber,
  first,
  onAsk,
  onEnd,
}) {
  const { values } = useContext(InitializrContext)
  const [asked, setAsked] = useState([first])
  const [step, setStep] = useState(isStill() ? 2 : 0)
  const tools = getTools(entity, values)

  useEffect(() => {
    if (step === 2) return undefined
    const timer = setTimeout(() => setStep(step + 1), 600)
    return () => clearTimeout(timer)
  }, [asked, step])

  const askNext = () => {
    const next = asked[asked.length - 1] + 1
    if (next === tools.length && onEnd) {
      onEnd()
      return
    }
    setAsked([...asked, next % tools.length])
    setStep(isStill() ? 2 : 0)
    onAsk(tools[next % tools.length].operation)
  }

  return (
    <McpChat chatNumber={chatNumber} tools={tools} asked={asked} step={step}>
      {(tools.length > 1 || onEnd) && (
        <button type='button' className='mcp-next' onClick={askNext}>
          Try another tool
        </button>
      )}
    </McpChat>
  )
}

McpPreview.defaultProps = { onEnd: undefined }

McpPreview.propTypes = {
  entity: PropTypes.shape({ className: PropTypes.string }).isRequired,
  // Each number has its own assistant.
  chatNumber: PropTypes.number.isRequired,
  // The place of the tool that is asked for first
  first: PropTypes.number.isRequired,
  onAsk: PropTypes.func.isRequired,
  // Goes on with another entity after the last tool. Without it, the first
  // tool is next.
  onEnd: PropTypes.func,
}
