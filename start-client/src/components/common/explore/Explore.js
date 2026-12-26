import '../../../styles/explore.scss'

import FileSaver from 'file-saver'
import JSZip from 'jszip'
import PropTypes from 'prop-types'
import get from 'lodash/get'
import React, {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { toast } from 'react-toastify'

import Actions from '../builder/Actions'
import Code from './Code'
import Select, { getFolder } from './Select'
import Tree from './Tree'
import useWindowsUtils from '../../utils/WindowsUtils'
import { AppContext } from '../../reducer/App'
import { Button } from '../form'
import { CopyButton } from '../builder/ConnectionPreview'
import { InitializrContext } from '../../reducer/Initializr'
import { getDtoNames } from '../builder/dtos'
import {
  createTree,
  findRoot,
  isOfEntity,
  joinFolders,
  listFiles,
  matchEntity,
} from '../../utils/Zip'

// How much of the project comes from the entities.
const describe = (files, names, pattern) => {
  const { length } = files.filter(file => isOfEntity(file, pattern))
  if (length === 0) return `${files.length} files`
  return `${length} of the ${files.length} files come from your ${
    names.length === 1 ? 'entity' : `${names.length} entities`
  }`
}

// The whole project before it is downloaded. It covers the page.
function Explorer({ onClose, projectName, blob }) {
  const { dispatch } = useContext(AppContext)
  const { values } = useContext(InitializrContext)
  const names = get(values, 'domainClassDescriptions', [])
    .map(({ className }) => className)
    .filter(Boolean)
  const pattern = matchEntity([...names, ...getDtoNames(values)])

  const dialog = useRef(null)
  const code = useRef(null)
  const [project, setProject] = useState(null)
  const [picked, setPicked] = useState(null)
  const [isSource, setIsSource] = useState(false)
  const windowsUtils = useWindowsUtils()

  useLayoutEffect(() => {
    const { current } = dialog
    current.showModal()
    // Gives the focus back, also when the page closes it.
    return () => current.close()
  }, [])

  useEffect(() => {
    if (!blob) return undefined
    let isOpen = true
    const load = async () => {
      const zip = await new JSZip().loadAsync(blob)
      const path = `${findRoot(zip)}/`
      const result = await createTree(zip.files, path, path, zip)
      if (isOpen) setProject(result)
    }
    load().catch(() => {
      if (!isOpen) return
      dispatch({ type: 'UPDATE', payload: { explore: false } })
      toast.error(`Could not read the ZIP project.`)
    })
    return () => {
      isOpen = false
    }
  }, [blob, dispatch])

  const files = project ? listFiles(project.tree) : []
  const first = `${names[0]}.java`.toLowerCase()
  const selected =
    picked ||
    files.find(({ filename }) => filename.toLowerCase() === first) ||
    get(project, 'selected') ||
    files.find(({ language }) => language)

  const select = file => {
    setPicked(file)
    setIsSource(false)
    code.current.scrollTo(0, 0)
  }

  const download = () =>
    FileSaver.saveAs(
      new Blob([selected.content], { type: 'text/plain;charset=utf-8' }),
      selected.filename
    )

  return (
    <dialog
      ref={dialog}
      className='explorer'
      aria-labelledby='explorer-title'
      onClose={event => {
        // In development React closes it and opens it again.
        if (!event.target.open) onClose()
      }}
    >
      <div className='explorer-side'>
        <h2 id='explorer-title'>{projectName}</h2>
        <p className='page-note' role='status'>
          {selected
            ? describe(files, names, pattern)
            : 'Making your project...'}
        </p>
        {selected ? (
          <>
            <Tree
              items={joinFolders(project.tree.children)}
              selected={selected}
              pattern={pattern}
              onSelect={select}
            />
            <Select files={files} selected={selected} onSelect={select} />
          </>
        ) : (
          <div className='tree-loading' aria-hidden />
        )}
      </div>
      <div className='explorer-file'>
        {selected && (
          <>
            <h3>
              <span>{getFolder(selected)}</span>
              {selected.filename}
            </h3>
            <div className='explorer-file-actions'>
              {selected.language === 'markdown' && (
                <Button
                  id='explore-source'
                  onClick={() => setIsSource(!isSource)}
                >
                  {isSource ? 'Preview' : 'Source'}
                </Button>
              )}
              <CopyButton key={selected.path} text={selected.content} />
              <Button id='explore-download-file' onClick={download}>
                Download file
              </Button>
            </div>
          </>
        )}
      </div>
      {/* Focusable, so that the arrow keys can scroll it. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div ref={code} className='explorer-code' tabIndex={0}>
        {selected && <Code item={selected} isSource={isSource} />}
      </div>
      <Actions>
        <Button
          id='explore-download'
          variant='primary'
          onClick={() => FileSaver.saveAs(blob, projectName)}
          hotkey={`${windowsUtils.symb} + ⏎`}
          disabled={!selected}
        >
          Download project
        </Button>
        <Button
          id='explore-close'
          onClick={() => dialog.current.close()}
          hotkey='Esc'
        >
          Close
        </Button>
      </Actions>
    </dialog>
  )
}

Explorer.defaultProps = {
  projectName: '',
  blob: null,
}

Explorer.propTypes = {
  onClose: PropTypes.func.isRequired,
  projectName: PropTypes.string,
  blob: PropTypes.instanceOf(Blob),
}

export default function Explore({ open, onClose, projectName, blob }) {
  return open ? (
    <Explorer onClose={onClose} projectName={projectName} blob={blob} />
  ) : null
}

Explore.defaultProps = {
  projectName: '',
  blob: null,
}

Explore.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  projectName: PropTypes.string,
  blob: PropTypes.instanceOf(Blob),
}
