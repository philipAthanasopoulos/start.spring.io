import PropTypes from 'prop-types'
import React, { useEffect, useRef, useState } from 'react'
import { LuChevronRight, LuFile, LuFolder, LuFolderOpen } from 'react-icons/lu'

// The name of an entity is marked, as on the landing page.
function Name({ children, pattern }) {
  const [name] = children.match(pattern) || ['']
  return (
    <span className='tree-name'>
      {name && <mark>{name}</mark>}
      {children.slice(name.length)}
    </span>
  )
}

Name.propTypes = {
  children: PropTypes.string.isRequired,
  pattern: PropTypes.instanceOf(RegExp).isRequired,
}

export default function Tree({ items, selected, pattern, onSelect }) {
  // Starts with the way to the file that is shown.
  const [open, setOpen] = useState(() => [selected.path])
  const list = useRef(null)
  const isOpen = path => open.some(it => it.startsWith(path))
  const toggle = path =>
    setOpen(
      isOpen(path)
        ? // The folder around it stays open.
          [
            ...open.filter(it => !it.startsWith(path)),
            path.replace(/[^/]+\/$/, ''),
          ]
        : [...open, path]
    )

  useEffect(() => {
    list.current
      .querySelector('[aria-current]')
      .scrollIntoView({ block: 'nearest' })
    // Only down, not sideways
    list.current.scrollLeft = 0
  }, [])

  const renderItem = item => {
    const { type, path, filename, language } = item
    if (type === 'file') {
      return (
        <li key={path}>
          <button
            type='button'
            className='tree-item'
            disabled={!language}
            title={language ? undefined : 'No preview'}
            aria-current={path === selected.path || undefined}
            onClick={() => onSelect(item)}
          >
            <LuFile />
            <Name pattern={pattern}>{filename}</Name>
          </button>
        </li>
      )
    }
    return (
      <li key={path}>
        <button
          type='button'
          className='tree-item is-folder'
          aria-expanded={isOpen(path)}
          onClick={() => toggle(path)}
        >
          <LuChevronRight className='tree-arrow' />
          {isOpen(path) ? (
            <LuFolderOpen className='folder-icon' />
          ) : (
            <LuFolder className='folder-icon' />
          )}
          <Name pattern={pattern}>{filename}</Name>
        </button>
        {isOpen(path) && <ul>{item.children.map(renderItem)}</ul>}
      </li>
    )
  }

  return (
    <ul ref={list} className='tree'>
      {items.map(renderItem)}
    </ul>
  )
}

Tree.propTypes = {
  items: PropTypes.arrayOf(PropTypes.shape({ type: PropTypes.string }))
    .isRequired,
  selected: PropTypes.shape({ path: PropTypes.string.isRequired }).isRequired,
  pattern: PropTypes.instanceOf(RegExp).isRequired,
  onSelect: PropTypes.func.isRequired,
}
