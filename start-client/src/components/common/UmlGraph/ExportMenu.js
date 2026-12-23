import FileSaver from 'file-saver'
import PropTypes from 'prop-types'
import React, { useEffect, useRef, useState } from 'react'
import { LuChevronDown } from 'react-icons/lu'
import { toast } from 'react-toastify'

import toCode from './toCode'
import toImage from './toImage'

// The keys are also the endings of the files.
const groups = [
  {
    name: 'Image',
    options: [
      { key: 'png', text: 'PNG', hint: 'For documents and chats' },
      { key: 'jpg', text: 'JPG', hint: 'Opens everywhere' },
      { key: 'svg', text: 'SVG', hint: 'Sharp at any size' },
    ],
  },
  {
    name: 'Code',
    options: [
      { key: 'drawio', text: 'draw.io', hint: 'Edit it in diagrams.net' },
      { key: 'mmd', text: 'Mermaid', hint: 'For Markdown and GitHub' },
      { key: 'puml', text: 'PlantUML', hint: 'For IntelliJ and docs tools' },
    ],
  },
]

export default function ExportMenu({ diagram, svg, background, name }) {
  const [open, setOpen] = useState(false)
  const trigger = useRef(null)
  const panel = useRef(null)

  useEffect(() => {
    if (open) panel.current.focus({ preventScroll: true })
  }, [open])

  const close = () => {
    trigger.current.focus({ preventScroll: true })
    setOpen(false)
  }

  const save = async (key, group) => {
    close()
    try {
      const file =
        group === 'Image'
          ? await toImage(svg.current, key, background)
          : new Blob([toCode(key, diagram)], {
              type: 'text/plain;charset=utf-8',
            })
      FileSaver.saveAs(file, `${name}.${key}`)
    } catch (error) {
      toast.error('The diagram could not be exported. Try another format.')
    }
  }

  return (
    // Only listens to the buttons in it.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className='export'
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={event => {
        if (event.key === 'Escape' && open) close()
      }}
    >
      <button
        type='button'
        id='export-diagram'
        ref={trigger}
        className='button'
        aria-expanded={open}
        // Keeps the focus in the panel, so this click closes it.
        onMouseDown={event => open && event.preventDefault()}
        onClick={open ? close : () => setOpen(true)}
      >
        <span className='button-content'>
          Export as
          <LuChevronDown />
        </span>
      </button>
      {open && (
        <div ref={panel} tabIndex={-1} className='type-panel export-panel'>
          {groups.map(group => (
            <div
              key={group.name}
              role='group'
              aria-label={group.name}
              className='export-group'
            >
              <span className='type-group-name'>{group.name}</span>
              {group.options.map(({ key, text, hint }) => (
                <button
                  key={key}
                  type='button'
                  className='export-option'
                  onClick={() => save(key, group.name)}
                >
                  <strong>{text}</strong>
                  <span>{hint}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

ExportMenu.propTypes = {
  diagram: PropTypes.shape({
    classes: PropTypes.arrayOf(PropTypes.shape({ name: PropTypes.string })),
    tables: PropTypes.arrayOf(PropTypes.shape({ name: PropTypes.string })),
    links: PropTypes.arrayOf(PropTypes.shape({ from: PropTypes.number })),
    plan: PropTypes.shape({ vertical: PropTypes.bool }),
  }).isRequired,
  svg: PropTypes.shape({ current: PropTypes.instanceOf(Element) }).isRequired,
  background: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
}
