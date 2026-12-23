import React, { useContext } from 'react'
import { LuMoon, LuSun } from 'react-icons/lu'
import { flushSync } from 'react-dom'

import { AppContext } from '../../reducer/App'

// Shows the theme you get by pressing it.
export default function ThemeButton() {
  const { theme, dispatch } = useContext(AppContext)
  const other = theme === 'dark' ? 'light' : 'dark'
  const label = `Switch to ${other} theme`

  const onClick = () => {
    const change = () =>
      flushSync(() => dispatch({ type: 'UPDATE', payload: { theme: other } }))
    // Browsers that can will fade the whole page from one theme to the other.
    if (
      document.startViewTransition &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      document.startViewTransition(change)
    } else {
      change()
    }
  }

  return (
    <button
      type='button'
      className='theme-button'
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {theme === 'dark' ? <LuSun size={24} /> : <LuMoon size={24} />}
    </button>
  )
}
