import Highlight from 'prism-react-renderer'
import PropTypes from 'prop-types'
import React from 'react'
import get from 'lodash/get'
import ReactMarkdown from 'react-markdown'

import Prism from '../../utils/Prism'
import 'prismjs/components/prism-java'
import 'prismjs/components/prism-kotlin'
import 'prismjs/components/prism-properties'
import 'prismjs/components/prism-groovy'
import 'prismjs/components/prism-git'
import 'prismjs/components/prism-hcl'
import 'prismjs/components/prism-markup'

function Code({ item }) {
  const code = get(item, 'content', '').replace(/\t/g, '  ')
  const language = get(item, 'language')
  if (language === 'markdown' && !get(item, 'force', false)) {
    return (
      <div className='markdown'>
        <ReactMarkdown linkTarget='_blank'>{code}</ReactMarkdown>
      </div>
    )
  }
  return (
    // eslint-disable-next-line no-undef
    <Highlight Prism={Prism} code={code} language={language}>
      {({ className, style, tokens, getLineProps, getTokenProps }) => {
        let groupLine = tokens.length > 9 ? '2' : '1'
        groupLine = tokens.length > 99 ? '3' : groupLine
        groupLine = tokens.length > 999 ? '4' : groupLine
        return (
          <pre className={`${className} line-${groupLine}`} style={style}>
            {tokens.map((line, i) => {
              const props = getLineProps({ line, key: i })
              return (
                <div
                  key={get(props, 'key')}
                  className={get(props, 'className')}
                >
                  <span data-value={i + 1} className='explorer-number' />
                  {line.map((token, key) => {
                    const props2 = getTokenProps({ token, key })
                    return (
                      <span
                        className={get(props2, 'className')}
                        style={get(props2, 'style')}
                        key={get(props2, 'key')}
                      >
                        {get(props2, 'children')}
                      </span>
                    )
                  })}
                </div>
              )
            })}
          </pre>
        )
      }}
    </Highlight>
  )
}

Code.defaultProps = {
  item: {
    content: '',
    force: false,
    language: 'md',
  },
}

Code.propTypes = {
  item: PropTypes.shape({
    content: PropTypes.string,
    force: PropTypes.bool,
    language: PropTypes.string,
  }),
}

export default Code
