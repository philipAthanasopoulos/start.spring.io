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

function Code({ item, isSource }) {
  const code = get(item, 'content', '').replace(/\t/g, '  ')
  const language = get(item, 'language')
  if (language === 'markdown' && !isSource) {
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
        return (
          <pre className={className} style={style}>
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
    language: 'md',
  },
  isSource: false,
}

Code.propTypes = {
  item: PropTypes.shape({
    content: PropTypes.string,
    language: PropTypes.string,
  }),
  isSource: PropTypes.bool,
}

export default Code
