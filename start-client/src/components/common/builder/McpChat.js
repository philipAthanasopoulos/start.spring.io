import PropTypes from 'prop-types'
import React, { forwardRef, useEffect, useRef } from 'react'
import {
  SiClaude,
  SiGithubcopilot,
  SiGooglegemini,
  SiPerplexity,
} from 'react-icons/si'

import MarkedCode from '../layout/MarkedCode'
import { isStill } from '../../utils/Rows'

// Every entity has its own chat, with another one.
const assistants = [
  ['Claude', SiClaude],
  ['Copilot', SiGithubcopilot],
  ['Gemini', SiGooglegemini],
  ['Perplexity', SiPerplexity],
]

const shownColumns = 3

const writeCall = ({ name, values }) =>
  values.length
    ? `«${name}»\n${values.map(pair => `  ${pair.join(': ')}`).join('\n')}`
    : `«${name}»`

// One request and its answer. `step` is how far it got: asked, arrived at the
// tool, answered.
function Exchange({ tool, step }) {
  return (
    <>
      <p className='mcp-message is-mine'>{tool.ask}</p>
      {step > 0 && (
        <div className='mcp-call'>
          <span>Used a tool in your project</span>
          <MarkedCode>{writeCall(tool)}</MarkedCode>
        </div>
      )}
      {step < 2 ? (
        <div className='mcp-message is-typing' role='img' aria-label='Typing'>
          <span />
          <span />
          <span />
        </div>
      ) : (
        <div className='mcp-message'>
          <p>{tool.reply}</p>
          {tool.rows.length > 0 && (
            <table>
              <thead>
                <tr>
                  {tool.rows[0].slice(0, shownColumns).map(([name]) => (
                    <th key={name}>{name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tool.rows.map(row => (
                  <tr key={row[0][1]}>
                    {row.slice(0, shownColumns).map(([name, value]) => (
                      <td key={name}>{value}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <caption>Example data</caption>
            </table>
          )}
        </div>
      )}
    </>
  )
}

Exchange.propTypes = {
  tool: PropTypes.shape({
    ask: PropTypes.string,
    reply: PropTypes.string,
    rows: PropTypes.arrayOf(
      PropTypes.arrayOf(PropTypes.arrayOf(PropTypes.string))
    ),
  }).isRequired,
  step: PropTypes.number.isRequired,
}

// A chat with an assistant that uses the tools. Only the last request can
// still be under way, and `step` is how far it got.
const McpChat = forwardRef(
  ({ chatNumber, tools, asked, step, children }, ref) => {
    const messages = useRef(null)
    const [assistant, Icon] = assistants[chatNumber % assistants.length]

    // Keeps the last message in view, like a chat does.
    useEffect(() => {
      messages.current.scrollTo({
        top: messages.current.scrollHeight,
        behavior: isStill() ? 'auto' : 'smooth',
      })
    }, [asked, step])

    return (
      <section className='mcp-chat' ref={ref}>
        <h3>
          <Icon size={20} aria-hidden='true' />
          {assistant}
        </h3>
        <div
          className='mcp-messages'
          ref={messages}
          role='log'
          aria-label={`Example chat with ${assistant}`}
        >
          {asked.map((index, i) => (
            <Exchange
              // Messages are only added at the end.
              // eslint-disable-next-line react/no-array-index-key
              key={i}
              tool={tools[index]}
              step={i === asked.length - 1 ? step : 2}
            />
          ))}
        </div>
        {children}
      </section>
    )
  }
)

McpChat.defaultProps = { chatNumber: 0, children: null }

McpChat.propTypes = {
  // Each number has its own assistant.
  chatNumber: PropTypes.number,
  tools: PropTypes.arrayOf(PropTypes.shape({ name: PropTypes.string }))
    .isRequired,
  // The places of the tools that were asked for
  asked: PropTypes.arrayOf(PropTypes.number).isRequired,
  step: PropTypes.number.isRequired,
  children: PropTypes.node,
}

export default McpChat
