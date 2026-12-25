import PropTypes from 'prop-types'
import React from 'react'

// Text with the «marked» words highlighted
export function Marked({ children }) {
  return children.split(/«(.+?)»/).map((part, i) =>
    // eslint-disable-next-line react/no-array-index-key
    i % 2 ? <mark key={`${i}-${part}`}>{part}</mark> : part
  )
}

Marked.propTypes = { children: PropTypes.string.isRequired }

// Code on a paper sheet
export default function MarkedCode({ children }) {
  return (
    <pre className='home-sheet-code'>
      <code>
        <Marked>{children}</Marked>
      </code>
    </pre>
  )
}

MarkedCode.propTypes = { children: PropTypes.string.isRequired }
