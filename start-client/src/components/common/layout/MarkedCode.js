import PropTypes from 'prop-types'
import React from 'react'

// Code on a paper sheet, with the «marked» words highlighted.
export default function MarkedCode({ children }) {
  return (
    <pre className='home-sheet-code'>
      <code>
        {children.split(/«(.+?)»/).map((part, i) =>
          // eslint-disable-next-line react/no-array-index-key
          i % 2 ? <mark key={`${i}-${part}`}>{part}</mark> : part
        )}
      </code>
    </pre>
  )
}

MarkedCode.propTypes = { children: PropTypes.string.isRequired }
