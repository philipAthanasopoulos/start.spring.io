import PropTypes from 'prop-types'
import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

// Making a page smaller can leave a line of light below its navbar.
const fill = 'header { box-shadow: 0 1px var(--navbar); }'

// A document of its own, so the page has none of our styles, and is as wide as
// a real one. Scripts can't run in it.
export default function PageFrame({ sheets, theme, isDark, body, children }) {
  const [page, setPage] = useState(null)

  useEffect(() => {
    if (!page) return
    page.body.className = body
    page.documentElement.dataset.bsTheme = isDark ? 'dark' : 'light'
  }, [page, body, isDark])

  return (
    <>
      <iframe
        title='Preview'
        srcDoc='<!DOCTYPE html><html lang="en"><body></body></html>'
        sandbox='allow-same-origin'
        onLoad={event => setPage(event.target.contentDocument)}
      />
      {page &&
        createPortal(
          <>
            {sheets.map(sheet => (
              <link key={sheet} rel='stylesheet' href={sheet} />
            ))}
            <style>{theme + fill}</style>
            {children}
          </>,
          page.body
        )}
    </>
  )
}

PageFrame.propTypes = {
  sheets: PropTypes.arrayOf(PropTypes.string).isRequired,
  theme: PropTypes.string.isRequired,
  isDark: PropTypes.bool.isRequired,
  body: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
}
