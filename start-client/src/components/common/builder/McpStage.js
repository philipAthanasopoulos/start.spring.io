import PropTypes from 'prop-types'
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { SiClaude } from 'react-icons/si'

import McpChat from './McpChat'
import getTools, { getNamedFields } from './mcpTools'
import { isStill } from '../../utils/Rows'

const shownFields = 4
const flight = { duration: 800, easing: 'cubic-bezier(0.5, 0, 0.3, 1)' }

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

// A class with its tools, and a chat with an assistant that uses them. For
// another class, give it another key.
export default function McpStage({ entity }) {
  // The tools that were asked for in this chat. Only the last one can still
  // be under way.
  const [asked, setAsked] = useState([0])
  const [step, setStep] = useState(0)
  const [route, setRoute] = useState('')
  const [seen, setSeen] = useState(false)
  const stage = useRef(null)
  const chat = useRef(null)
  const card = useRef(null)
  const badge = useRef(null)

  const tools = getTools(entity)
  const fields = getNamedFields(entity)
  const current = asked[asked.length - 1]

  const ask = tool => {
    setAsked([...asked, tool])
    setStep(0)
    setSeen(true)
  }

  // The first question waits until the chat is well in view.
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([{ isIntersecting }]) => isIntersecting && setSeen(true),
      { rootMargin: '-30% 0px' }
    )
    observer.observe(stage.current)
    return () => observer.disconnect()
  }, [])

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
  }, [current])

  // The assistant goes to the tool and comes back with the answer.
  useEffect(() => {
    if (isStill()) {
      setStep(2)
      return undefined
    }
    if (!seen) return undefined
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
  }, [asked, seen])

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
    <div className='mcp-stage' ref={stage}>
      <section className='mcp-class' ref={card}>
        <h3>{entity.className}</h3>
        <ul className='mcp-fields'>
          {fields
            .slice(0, fields.length > shownFields + 1 ? shownFields : undefined)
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
                onClick={() => ask(i)}
              >
                + {name}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <svg className='mcp-route' aria-hidden='true'>
        <path
          key={`${seen}-${asked.length}`}
          d={route}
          pathLength='1'
          strokeDasharray='1'
        />
      </svg>

      <McpChat ref={chat} tools={tools} asked={asked} step={step} />

      <span
        className='mcp-badge'
        ref={badge}
        aria-hidden='true'
        style={{ offsetPath: route ? `path('${route}')` : undefined }}
      >
        <SiClaude size={20} />
      </span>
    </div>
  )
}

McpStage.propTypes = {
  entity: PropTypes.shape({
    className: PropTypes.string,
    fields: PropTypes.arrayOf(PropTypes.shape({ fieldName: PropTypes.string })),
  }).isRequired,
}
