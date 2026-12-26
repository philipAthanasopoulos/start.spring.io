import React, { useContext, useLayoutEffect, useRef } from 'react'
import { BsDiagram2Fill } from 'react-icons/bs'
import { FaServer, FaShapes } from 'react-icons/fa6'
import { LuAppWindow, LuOrigami } from 'react-icons/lu'
import { VscMcp } from 'react-icons/vsc'
import { Link } from 'react-router'
import { Logo } from '../layout'
import { AppContext } from '../../reducer/App'
import { InitializrContext } from '../../reducer/Initializr'
import findProblems from '../builder/problems'
import Media from '../layout/Media'

const tabs = [
  { key: 'project', text: 'Project', Icon: LuOrigami },
  { key: 'infrastructure', text: 'Infrastructure', Icon: FaServer },
  { key: 'entities', text: 'Entities', Icon: FaShapes },
  { key: 'diagram', text: 'Diagram', Icon: BsDiagram2Fill, badge: 'New' },
  { key: 'frontend', text: 'Frontend', Icon: LuAppWindow, badge: 'New' },
  { key: 'mcp', text: 'MCP server', Icon: VscMcp, badge: 'New' },
]

function Navbar() {
  const { dispatch, activeTab } = useContext(AppContext)
  const { count } = findProblems(useContext(InitializrContext).values)
  const selected = useRef(null)
  const previous = useRef(null)

  useLayoutEffect(() => {
    const item = selected.current
    if (!item) return
    const from = previous.current
    previous.current = item
    if (from && from !== item) window.scrollTo(0, 0)
    // On small screens the menu scrolls sideways.
    item.scrollIntoView({ block: 'nearest', inline: 'center' })
    if (
      from &&
      from !== item &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      // The marker glides over from the previous item.
      const x = from.offsetLeft - item.offsetLeft
      const y = from.offsetTop - item.offsetTop
      item.lastElementChild.animate(
        [
          {
            transform: `translate(${x}px, ${y}px)`,
            width: `${from.offsetWidth}px`,
          },
          { transform: 'none', width: `${item.offsetWidth}px` },
        ],
        { duration: 320, easing: 'cubic-bezier(0.6, 0, 0.2, 1)' }
      )
    }
  }, [activeTab])

  return (
    <nav className='navbar'>
      <Link to='/' style={{ textDecoration: 'none', color: 'inherit' }}>
        <div className='logo'>
          <Logo />
          <h1>Bootcrane</h1>
        </div>
      </Link>
      <ul>
        {tabs.map(({ key, text, Icon, badge }) => (
          <li
            key={key}
            className={activeTab === key ? 'selected' : ''}
            ref={activeTab === key ? selected : null}
          >
            <button
              type='button'
              aria-current={activeTab === key ? 'page' : undefined}
              onClick={() => dispatch({ type: 'SET_TAB', payload: key })}
            >
              <Icon />
              <span className='navbar-text'>{text}</span>
              {badge && <span className='badge'>{badge}</span>}
              {key === 'entities' && count > 0 && (
                <span className='badge is-problem'>{count} to fix</span>
              )}
            </button>
            {activeTab === key && <span className='navbar-marker' />}
          </li>
        ))}
      </ul>
      <Media />
    </nav>
  )
}

export default Navbar
