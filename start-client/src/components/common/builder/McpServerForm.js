import PropTypes from 'prop-types'
import React, {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import get from 'lodash/get'
import {
  SiClaude,
  SiGithubcopilot,
  SiGooglegemini,
  SiPerplexity,
} from 'react-icons/si'

import Control from './Control'
import MarkedCode from '../layout/MarkedCode'
import getTools, { getNamedFields, hasTools } from './mcpTools'
import { InitializrContext } from '../../reducer/Initializr'
import { Radio } from '../form'
import { isStill } from '../../utils/Rows'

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

// Every entity has its own chat, with another one.
const assistants = [
  ['Claude', SiClaude],
  ['Copilot', SiGithubcopilot],
  ['Gemini', SiGooglegemini],
  ['Perplexity', SiPerplexity],
]

const shownFields = 4
const shownColumns = 3
const flight = { duration: 800, easing: 'cubic-bezier(0.5, 0, 0.3, 1)' }

const writeCall = ({ name, values }) =>
  values.length
    ? `«${name}»\n${values.map(pair => `  ${pair.join(': ')}`).join('\n')}`
    : `«${name}»`

const isStacked = (chat, card) =>
  chat.offsetLeft < card.offsetLeft + card.offsetWidth

// The line from the chat to the tool, or to the class if that is above it.
const getRoute = (chat, card, tool) => {
  if (isStacked(chat, card)) {
    const from = [chat.offsetLeft + chat.offsetWidth - 72, chat.offsetTop]
    const to = [card.offsetLeft + 72, card.offsetTop + card.offsetHeight]
    const middle = (from[1] + to[1]) / 2
    return `M${from} C${from[0]},${middle} ${to[0]},${middle} ${to}`
  }
  const from = [chat.offsetLeft, chat.offsetTop + 26]
  const to = [
    card.offsetLeft + card.offsetWidth,
    tool.offsetTop + tool.offsetHeight / 2,
  ]
  const middle = (from[0] + to[0]) / 2
  return `M${from} C${middle},${from[1]} ${middle},${to[1]} ${to}`
}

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

function McpServerForm() {
  const { values } = useContext(InitializrContext)
  const own = get(values, 'domainClassDescriptions', []).filter(
    entity => entity.className && getNamedFields(entity).length
  )
  const entities = own.some(hasTools) ? own : [example, ...own]

  const [picked, setPicked] = useState(entities.findIndex(hasTools))
  // The tools that were asked for in this chat. Only the last one can still
  // be under way.
  const [asked, setAsked] = useState([0])
  const [step, setStep] = useState(0)
  const [route, setRoute] = useState('')
  const stage = useRef(null)
  const chat = useRef(null)
  const messages = useRef(null)
  const card = useRef(null)
  const badge = useRef(null)

  const entity = entities[picked]
  const tools = getTools(entity)
  const fields = getNamedFields(entity)
  const [assistant, Icon] = assistants[picked % assistants.length]
  const current = asked[asked.length - 1]

  const ask = history => {
    setAsked(history)
    setStep(0)
  }

  useLayoutEffect(() => {
    const draw = () =>
      setRoute(
        getRoute(
          chat.current,
          card.current,
          card.current.querySelector('[aria-pressed="true"]')
        )
      )
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(stage.current)
    observer.observe(card.current)
    return () => observer.disconnect()
  }, [picked, current])

  // The assistant goes to the tool and comes back with the answer.
  useEffect(() => {
    if (isStill()) {
      setStep(2)
      return undefined
    }
    const flights = []
    const fly = frames => {
      flights.push(badge.current.animate(frames, flight))
      return flights[flights.length - 1].finished
    }
    const start = setTimeout(async () => {
      try {
        await fly({
          offsetDistance: ['0%', '100%'],
          opacity: [0, 1, 1, 1],
        })
        setStep(1)
        await fly({
          offsetDistance: ['100%', '100%', '0%'],
          opacity: [1, 1, 1, 0],
        })
        setStep(2)
      } catch (e) {
        // Another request came in between.
      }
    }, 350)
    return () => {
      clearTimeout(start)
      flights.forEach(animation => animation.cancel())
    }
  }, [picked, asked])

  // Keeps the last message in view, like a chat does.
  useEffect(() => {
    messages.current.scrollTo({
      top: messages.current.scrollHeight,
      behavior: isStill() ? 'auto' : 'smooth',
    })
  }, [asked, step])

  // On a small screen the chat is below the tools.
  useEffect(() => {
    if (asked.length > 1 && isStacked(chat.current, card.current)) {
      chat.current.scrollIntoView({
        block: 'center',
        behavior: isStill() ? 'auto' : 'smooth',
      })
    }
  }, [asked])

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
          onChange={key => {
            setPicked(+key)
            ask([current])
          }}
        />
      </div>

      {!entities.every(hasTools) && (
        <p className='page-note mcp-note'>
          The dashed ones have no tools yet. They need a REST or web controller,
          which you turn on under Entities.
        </p>
      )}

      <div className='mcp-stage' ref={stage}>
        <section className='mcp-class' ref={card}>
          <h3>{entity.className}</h3>
          <ul className='mcp-fields'>
            {fields
              .slice(
                0,
                fields.length > shownFields + 1 ? shownFields : undefined
              )
              .map(({ fieldName, classType }) => (
                <li key={fieldName}>
                  - {fieldName}
                  <span>: {classType.split('.').pop()}</span>
                </li>
              ))}
            {fields.length > shownFields + 1 && (
              <li>
                <span>and {fields.length - shownFields} more</span>
              </li>
            )}
          </ul>
          <ul className='mcp-tools' aria-label='Tools'>
            {tools.map(({ name }, i) => (
              <li key={name}>
                <button
                  type='button'
                  aria-pressed={current === i}
                  onClick={() => ask([...asked, i])}
                >
                  + {name}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <svg className='mcp-route' aria-hidden='true'>
          <path
            key={`${picked}-${asked.length}`}
            d={route}
            pathLength='1'
            strokeDasharray='1'
          />
        </svg>

        <section className='mcp-chat' ref={chat}>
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
                key={`${picked}-${i}`}
                tool={tools[index]}
                step={i === asked.length - 1 ? step : 2}
              />
            ))}
          </div>
        </section>

        <span
          className='mcp-badge'
          ref={badge}
          aria-hidden='true'
          style={{ offsetPath: route ? `path('${route}')` : undefined }}
        >
          <Icon size={20} />
        </span>
      </div>
    </Control>
  )
}

export default McpServerForm
