import BodyClassName from 'react-body-classname'
import FileSaver from 'file-saver'
import get from 'lodash/get'
import React, {
  Suspense,
  lazy,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { toast } from 'react-toastify'

import useHash from './utils/Hash'
import useWindowsUtils from './utils/WindowsUtils'
import { AppContext } from './reducer/App'
import { DependencyDialog } from './common/dependency'
import { Fields } from './common/builder'
import { InitializrContext } from './reducer/Initializr'
import { getConfig, getInfo, getProject } from './utils/ApiUtils'
import { Button, Form } from './common/form'
import InfrastructureForm from './common/builder/InfrastructureForm'
import DomainClassForm from './common/builder/DomainClassForm'
import AssociationDescriptionsForm from './common/builder/AssociationDescriptionsForm'
import Actions from './common/builder/Actions'
import FrontendForm from './common/frontend/FrontendForm'
import McpServerForm from './common/builder/McpServerForm'

const Explore = lazy(() => import('./common/explore/Explore'))
const Diagram = lazy(() => import('./common/UmlGraph/Diagram'))
const Share = lazy(() => import('./common/share/Share'))
const History = lazy(() => import('./common/history/History'))
const HotKeys = lazy(() => import('./common/builder/HotKeys'))

export default function Application() {
  const {
    complete,
    dispatch,
    theme,
    share: shareOpen,
    explore: exploreOpen,
    history: historyOpen,
    activeTab,
    list,
    dependencies,
  } = useContext(AppContext)
  const {
    values,
    share,
    dispatch: dispatchInitializr,
  } = useContext(InitializrContext)

  const [blob, setBlob] = useState(null)
  const [generating, setGenerating] = useState(false)

  const buttonExplore = useRef(null)
  const buttonDependency = useRef(null)
  const buttonSubmit = useRef(null)

  const windowsUtils = useWindowsUtils()
  useHash()

  useEffect(() => {
    // Coming back from the landing page must not reset what was filled in.
    if (windowsUtils.origin && !complete) {
      // const url = `http://localhost:8000/metadata/client`
      const url = process.env.REACT_APP_METADATA_URL
      getInfo(url).then(jsonConfig => {
        const response = getConfig(jsonConfig)
        dispatchInitializr({ type: 'COMPLETE', payload: { ...response } })
        dispatch({ type: 'COMPLETE', payload: response })
      })
    }
  }, [complete, dispatch, dispatchInitializr, windowsUtils.origin])

  const onEscape = () => {
    setBlob(null)
    dispatch({
      type: 'UPDATE',
      payload: {
        list: false,
        share: false,
        explore: false,
        nav: false,
        history: false,
      },
    })
  }

  const onSubmit = async () => {
    if (generating || list) {
      return
    }
    setGenerating(true)
    const project = await getProject(values, get(dependencies, 'list')).catch(
      err => {
        toast.error(
          err || `Could not connect to server. Please check your network.`
        )
      }
    )
    setGenerating(false)
    if (project) {
      FileSaver.saveAs(project, `${get(values, 'meta.artifact')}.zip`)
      dispatch({ type: 'ADD_HISTORY', payload: share })
    }
  }

  const onExplore = async () => {
    setBlob(null)
    dispatch({ type: 'UPDATE', payload: { explore: true, list: false } })
    const project = await getProject(values, get(dependencies, 'list')).catch(
      err => {
        toast.error(
          err || `Could not connect to server. Please check your network.`
        )
        onEscape()
      }
    )
    setBlob(project)
  }

  const onShare = () => {
    dispatch({ type: 'UPDATE', payload: { share: true } })
  }

  return (
    <>
      <BodyClassName className={theme} />
      <Suspense fallback=''>
        <HotKeys
          onSubmit={() => {
            if (get(buttonSubmit, 'current')) {
              buttonSubmit.current.click()
            }
          }}
          onExplore={() => {
            if (get(buttonExplore, 'current')) {
              buttonExplore.current.click()
            }
          }}
          onDependency={event => {
            if (get(buttonDependency, 'current')) {
              buttonDependency.current.click()
            }
            event.preventDefault()
          }}
          onEscape={onEscape}
        />
      </Suspense>
      <div id='main'>
        {complete && (
          <Form onSubmit={onSubmit}>
            <DependencyDialog onClose={onEscape} />
            {(activeTab === 'project' || activeTab === '') && (
              <Fields refDependencies={buttonDependency} />
            )}
            {activeTab === 'infrastructure' && <InfrastructureForm />}
            {activeTab === 'entities' && (
              <div className='halves'>
                <DomainClassForm />
                <AssociationDescriptionsForm />
              </div>
            )}
            {activeTab === 'diagram' && (
              <Suspense fallback=''>
                <Diagram />
              </Suspense>
            )}
            {activeTab === 'frontend' && <FrontendForm />}
            {activeTab === 'mcp' && <McpServerForm />}
          </Form>
        )}
        <Actions>
          <Button
            id='generate-project'
            variant='primary'
            onClick={onSubmit}
            hotkey={`${windowsUtils.symb} + ⏎`}
            refButton={buttonSubmit}
            disabled={generating}
          >
            {generating ? 'Generating...' : 'Generate'}
          </Button>
          <Button
            id='explore-project'
            onClick={onExplore}
            hotkey='Ctrl + Space'
            refButton={buttonExplore}
          >
            Explore
          </Button>
          <Button id='share-project' onClick={onShare}>
            Share...
          </Button>
        </Actions>
      </div>
      <Suspense fallback=''>
        <Share open={shareOpen || false} shareUrl={share} onClose={onEscape} />
        <Explore
          projectName={`${get(values, 'meta.artifact')}.zip`}
          blob={blob}
          open={exploreOpen || false}
          onClose={onEscape}
        />
        <History open={historyOpen || false} onClose={onEscape} />
      </Suspense>
    </>
  )
}
