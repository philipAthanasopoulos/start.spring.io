import PropTypes from 'prop-types'
import React, { useEffect, useRef, useState } from 'react'

import MarkedCode from '../layout/MarkedCode'
import { Radio } from '../form'
import { getProject } from '../../utils/ApiUtils'

const architectures = [
  { key: 'MVC', text: 'Simple MVC' },
  { key: 'LAYERED', text: 'With services' },
]

const structures = [
  { key: 'BY_LAYER', text: 'By layer' },
  { key: 'BY_ENTITY', text: 'By entity' },
]

const load = async values => {
  const { default: JSZip } = await import('jszip')
  const { files } = await new JSZip().loadAsync(await getProject(values, []))
  return files
}

// Marks the name of the class. Very short names are in nearly every word.
const mark = (code, name) =>
  name.length < 3 ? code : code.replace(new RegExp(name, 'gi'), '«$&»')

// The files of the example, by kind and class. They open with the code that the
// generator writes for them.
export default function Files({ layers, classes, values, onChange }) {
  const { architecture, packageStructure } = values
  const isByEntity = packageStructure === 'BY_ENTITY'
  const [wanted, setWanted] = useState('')
  const [shown, setShown] = useState(null)
  // The arguments of the last file that was opened
  const latest = useRef([])
  const project = useRef(null)
  const opener = useRef(null)
  const count = layers
    .filter(({ isLeftOut }) => !isLeftOut)
    .flatMap(({ files }) => classes.flatMap(files)).length
  const id = JSON.stringify(values)

  const want = (...file) => {
    latest.current = file
    setWanted(file[1] || '')
  }

  const close = () => {
    want()
    setShown(null)
  }

  const open = async (kind, name, cls) => {
    want(kind, name, cls)
    const file = latest.current
    try {
      if (!project.current || project.current.id !== id) {
        project.current = { id, files: load(values) }
      }
      const files = await project.current.files
      const path = Object.keys(files).find(key => key.endsWith(`/${name}`))
      const code = await files[path].async('string')
      if (latest.current !== file) return
      setShown({
        kind,
        path: path.slice(path.indexOf('/') + 1),
        code: mark(code.replace(/\t/g, '    ').trimEnd(), cls),
      })
    } catch (e) {
      // The next click tries again.
      project.current = null
      if (latest.current !== file) return
      want()
      setShown({ kind })
    }
  }

  // An open file goes along with a choice, if it is still there.
  useEffect(() => {
    const [kind] = latest.current
    if (!kind) return
    if (layers.find(layer => layer.kind === kind).isLeftOut) close()
    else open(...latest.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  return (
    <section className={`home-files ${isByEntity ? 'is-by-entity' : ''}`}>
      <h2>
        {classes.length}{' '}
        {classes.length === 1 ? 'class becomes' : 'classes become'} {count}{' '}
        files
      </h2>
      <div className='home-files-head'>
        <p>
          All written for you, in the structure you like, with build file,
          settings and a first test on top. Open any of them: it’s the real
          code.
        </p>
        <div>
          <h3 id='home-layers'>Layers</h3>
          <Radio
            labelledBy='home-layers'
            options={architectures}
            selected={architecture}
            onChange={key => onChange({ architecture: key })}
          />
        </div>
        <div>
          <h3 id='home-folders'>Folders</h3>
          <Radio
            labelledBy='home-folders'
            options={structures}
            selected={packageStructure}
            onChange={key => onChange({ packageStructure: key })}
          />
        </div>
      </div>
      <div className='home-files-columns' aria-hidden='true'>
        {classes.map(({ cls, item }) => (
          <code key={cls} className='home-folder'>
            {item}/
          </code>
        ))}
      </div>
      <ul>
        {layers.map(({ kind, purpose, folder, files, isPage, isLeftOut }) => (
          <li
            key={kind}
            className={`${isPage ? 'is-page' : ''} ${
              isLeftOut ? 'is-left-out' : ''
            }`}
          >
            <h3>{kind}</h3>
            <code className='home-folder'>{folder}/</code>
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
                        else open(kind, file, one.cls)
                      }}
                    >
                      {isPage ? (
                        <span>{file.split('/')[0]}/</span>
                      ) : (
                        // Where the classes have no columns of their own
                        isByEntity && (
                          <span className='home-file-folder'>{one.item}/</span>
                        )
                      )}
                      {file.split('/').pop().split('.')[0]}
                      <wbr />.{file.split('.').pop()}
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
  layers: PropTypes.arrayOf(
    PropTypes.shape({
      kind: PropTypes.string.isRequired,
      purpose: PropTypes.string.isRequired,
      folder: PropTypes.string.isRequired,
      // The names of the files for one class
      files: PropTypes.func.isRequired,
      isPage: PropTypes.bool,
      isLeftOut: PropTypes.bool,
    })
  ).isRequired,
  classes: PropTypes.arrayOf(PropTypes.shape({ cls: PropTypes.string }))
    .isRequired,
  // eslint-disable-next-line react/forbid-prop-types
  values: PropTypes.object.isRequired,
  onChange: PropTypes.func.isRequired,
}
