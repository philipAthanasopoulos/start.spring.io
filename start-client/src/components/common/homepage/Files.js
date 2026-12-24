import PropTypes from 'prop-types'
import React, { useRef, useState } from 'react'

import MarkedCode from '../layout/MarkedCode'
import { getProject } from '../../utils/ApiUtils'

const load = async values => {
  const { default: JSZip } = await import('jszip')
  const { files } = await new JSZip().loadAsync(
    await getProject('', values, [])
  )
  return files
}

// Marks the name of the class. Very short names are in nearly every word.
const mark = (code, name) =>
  name.length < 3 ? code : code.replace(new RegExp(name, 'gi'), '«$&»')

// The files of the example, by kind and class. They open with the code that the
// generator writes for them.
export default function Files({ layers, classes, values }) {
  const [wanted, setWanted] = useState('')
  const [shown, setShown] = useState(null)
  const latest = useRef('')
  const project = useRef(null)
  const opener = useRef(null)
  const count = layers.flatMap(([, , files]) => classes.flatMap(files)).length

  const want = name => {
    latest.current = name
    setWanted(name)
  }

  const close = () => {
    want('')
    setShown(null)
  }

  const open = async (kind, name, { cls }) => {
    want(name)
    try {
      project.current = project.current || load(values)
      const files = await project.current
      const path = Object.keys(files).find(key => key.endsWith(`/${name}`))
      const code = await files[path].async('string')
      if (latest.current !== name) return
      setShown({
        kind,
        path: path.slice(path.indexOf('/') + 1),
        code: mark(code.replace(/\t/g, '    ').trimEnd(), cls),
      })
    } catch (e) {
      // The next click tries again.
      project.current = null
      if (latest.current !== name) return
      want('')
      setShown({ kind })
    }
  }

  return (
    <section className='home-files'>
      <h2>
        {classes.length}{' '}
        {classes.length === 1 ? 'class becomes' : 'classes become'} {count}{' '}
        files
      </h2>
      <p className='home-files-intro'>
        Open any of them to read the code. The build file, the settings and a
        first test come on top.
      </p>
      <ul>
        {layers.map(([kind, purpose, files]) => (
          <li key={kind}>
            <h3>{kind}</h3>
            <p>{purpose}</p>
            {classes.map(one => (
              <ul key={one.cls} aria-label={one.cls}>
                {files(one).map(file => (
                  <li key={file}>
                    <button
                      type='button'
                      aria-expanded={wanted === file}
                      onClick={e => {
                        opener.current = e.currentTarget
                        if (wanted === file) close()
                        else open(kind, file, one)
                      }}
                    >
                      {file.includes('/') && <span>{file.split('/')[0]}/</span>}
                      {file.split('/').pop()}
                    </button>
                  </li>
                ))}
              </ul>
            ))}
            {shown && shown.kind === kind && (
              <div className='home-file'>
                <div>
                  <div className='home-file-head'>
                    <strong aria-live='polite'>
                      {(shown.path || 'This file did not open')
                        .match(/[^/]+\/?/g)
                        .map((part, i) => (
                          // A long path breaks after a folder.
                          // eslint-disable-next-line react/no-array-index-key
                          <React.Fragment key={i}>
                            {part}
                            <wbr />
                          </React.Fragment>
                        ))}
                    </strong>
                    <button
                      type='button'
                      onClick={() => {
                        close()
                        opener.current.focus()
                      }}
                    >
                      Close
                    </button>
                  </div>
                  {shown.code ? (
                    <div
                      className='home-file-code'
                      role='region'
                      aria-label='Code'
                      // To scroll it with the keyboard in every browser.
                      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                      tabIndex={0}
                    >
                      <MarkedCode>{shown.code}</MarkedCode>
                    </div>
                  ) : (
                    <p>Check your connection, then try it again.</p>
                  )}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

Files.propTypes = {
  // The kind of file, what it is for, and its names for one class.
  // eslint-disable-next-line react/forbid-prop-types
  layers: PropTypes.arrayOf(PropTypes.array).isRequired,
  classes: PropTypes.arrayOf(PropTypes.shape({ cls: PropTypes.string }))
    .isRequired,
  // eslint-disable-next-line react/forbid-prop-types
  values: PropTypes.object.isRequired,
}
