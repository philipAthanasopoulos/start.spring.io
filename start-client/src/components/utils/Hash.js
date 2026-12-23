import queryString from 'query-string'
import { toast } from 'react-toastify'
import { useContext, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'

import { AppContext } from '../reducer/App'
import { InitializrContext } from '../reducer/Initializr'
import { isValidParams } from './ApiUtils'

// Links shared before the builder moved to #/app look like #!type=...
// This runs before the router reads the address, so they still open.
const upgradeOldLink = () => {
  const { hash } = window.location
  if (hash.startsWith('#!')) {
    window.history.replaceState(
      window.history.state,
      '',
      `#/app?${hash.slice(2)}`
    )
  }
}
upgradeOldLink()
window.addEventListener('popstate', upgradeOldLink)

// Loads the configuration from a shared link, #/app?type=...
export default function useHash() {
  const { search } = useLocation()
  const navigate = useNavigate()
  const { dispatch } = useContext(InitializrContext)
  const { config, complete, dispatch: dispatchApp } = useContext(AppContext)

  useEffect(() => {
    if (complete && search) {
      const params = queryString.parse(search)
      dispatch({ type: 'LOAD', payload: { params, lists: config.lists } })
      if (params.platformVersion) {
        dispatchApp({
          type: 'UPDATE_DEPENDENCIES',
          payload: { boot: params.platformVersion },
        })
      }
      navigate('/app', { replace: true })
      if (isValidParams(params)) {
        toast.success(`Configuration loaded.`)
      }
    }
  }, [complete, search, dispatch, dispatchApp, navigate, config])

  return null
}
