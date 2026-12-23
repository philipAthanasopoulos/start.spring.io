import PropTypes from 'prop-types'
import React, { useLayoutEffect, useRef, useState } from 'react'
import {
  BiCalendar,
  BiHash,
  BiKey,
  BiLink,
  BiText,
  BiToggleLeft,
} from 'react-icons/bi'

import groups from './typeOptions.json'

const icons = {
  Text: BiText,
  Numbers: BiHash,
  'Yes or no': BiToggleLeft,
  Dates: BiCalendar,
  'Unique ids': BiKey,
  'Links and files': BiLink,
}

const types = groups.flatMap(({ type, values }) =>
  values.map(item => ({ ...item, group: type }))
)

const find = value => types.find(type => type.value === value)

// The closest option in the row above or below.
const findVertical = (options, from, direction) => {
  const middle = option => option.offsetLeft + option.offsetWidth / 2
  const rows = options
    .map(option => option.offsetTop)
    .filter(top => (top - from.offsetTop) * direction > 0)
  if (rows.length === 0) return from
  const row = direction > 0 ? Math.min(...rows) : Math.max(...rows)
  return options
    .filter(option => option.offsetTop === row)
    .reduce((a, b) =>
      Math.abs(middle(b) - middle(from)) < Math.abs(middle(a) - middle(from))
        ? b
        : a
    )
}

function TypePicker({ id, value, onChange }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(value)
  const [place, setPlace] = useState({ up: false, room: 0 })
  const trigger = useRef(null)
  const panel = useRef(null)
  const typed = useRef({ text: '', time: 0 })

  const selected = find(value)
  const Icon = selected && icons[selected.group]

  useLayoutEffect(() => {
    if (!open) return
    // Keep clear of the action bar and, on small screens, the top bar.
    const { top, bottom } = trigger.current.getBoundingClientRect()
    const above = top - (window.innerWidth <= 1000 ? 105 : 0) - 12
    const below = window.innerHeight - bottom - 73 - 12
    const up = panel.current.scrollHeight > below && above > below
    setPlace({ up, room: Math.max(up ? above : below, 200) })
    panel.current.focus({ preventScroll: true })
  }, [open])

  const show = () => {
    setActive(selected ? value : types[0].value)
    setOpen(true)
  }

  const close = () => {
    trigger.current.focus({ preventScroll: true })
    setOpen(false)
  }

  const choose = type => {
    onChange(type)
    close()
  }

  const move = option => {
    setActive(option.dataset.value)
    option.scrollIntoView({ block: 'nearest' })
  }

  const findTyped = key => {
    const now = Date.now()
    const isNew = now - typed.current.time > 700
    const text = (isNew ? '' : typed.current.text) + key.toLowerCase()
    typed.current = { text, time: now }
    // One letter steps through its matches, more letters narrow it down.
    const start =
      types.findIndex(type => type.value === active) + (isNew ? 1 : 0)
    return [...types.slice(start), ...types.slice(0, start)].find(type =>
      type.label.toLowerCase().startsWith(text)
    )
  }

  const onKeyDown = event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const options = [...panel.current.querySelectorAll('[role=option]')]
    const index = options.findIndex(option => option.dataset.value === active)
    const actions = {
      Escape: close,
      Enter: () => choose(active),
      ' ': () => choose(active),
      ArrowRight: () => move(options[index + 1] || options[index]),
      ArrowLeft: () => move(options[index - 1] || options[index]),
      ArrowDown: () => move(findVertical(options, options[index], 1)),
      ArrowUp: () => move(findVertical(options, options[index], -1)),
      Home: () => move(options[0]),
      End: () => move(options[options.length - 1]),
    }
    if (actions[event.key]) {
      event.preventDefault()
      actions[event.key]()
    } else if (event.key === 'Tab') {
      // Tab goes on from the field itself.
      close()
    } else if (event.key.length === 1) {
      const match = findTyped(event.key)
      if (match) move(options[types.indexOf(match)])
    }
  }

  return (
    <div className='type-picker'>
      <button
        type='button'
        id={id}
        ref={trigger}
        className='type-button'
        aria-haspopup='listbox'
        aria-expanded={open}
        aria-label={`Field type: ${selected ? selected.label : 'not set'}`}
        // Keeps the focus in the panel, so this click closes it.
        onMouseDown={event => open && event.preventDefault()}
        onClick={open ? close : show}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            show()
          }
        }}
      >
        {Icon && <Icon />}
        <span>{selected ? selected.label : 'Select type'}</span>
      </button>
      {open && (
        <div
          ref={panel}
          role='listbox'
          tabIndex={-1}
          className={`type-panel ${place.up ? 'up' : ''}`}
          style={{ '--room': `${place.room}px` }}
          aria-label='Field type'
          aria-activedescendant={`${id}-${active}`}
          aria-describedby={`${id}-hint`}
          onKeyDown={onKeyDown}
          onBlur={() => setOpen(false)}
        >
          {groups.map(({ type, values }) => (
            <div
              key={type}
              role='group'
              aria-label={type}
              className='type-group'
            >
              <span className='type-group-name'>{type}</span>
              <div className='type-options'>
                {values.map(item => (
                  // The panel has the focus and handles the keys.
                  // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus
                  <div
                    key={item.value}
                    id={`${id}-${item.value}`}
                    data-value={item.value}
                    role='option'
                    aria-selected={item.value === value}
                    className={`type-option ${
                      item.value === active ? 'active' : ''
                    }`}
                    onMouseMove={() => setActive(item.value)}
                    onClick={() => choose(item.value)}
                  >
                    {item.label}
                  </div>
                ))}
              </div>
            </div>
          ))}
          <p id={`${id}-hint`} className='type-hint'>
            {find(active).hint}
          </p>
        </div>
      )}
    </div>
  )
}

TypePicker.defaultProps = {
  value: '',
}

TypePicker.propTypes = {
  id: PropTypes.string.isRequired,
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
}

export default TypePicker
