import PropTypes from 'prop-types'
import React, { useContext } from 'react'

import List from './List'
import useWindowsUtils from '../../utils/WindowsUtils'
import { AppContext } from '../../reducer/App'
import { Button } from '../form'

function Dependency({ refButton }) {
  const { dispatch, list } = useContext(AppContext)
  const windowsUtils = useWindowsUtils()
  return (
    <div className='dependencies'>
      <List />
      <Button
        id='explore-dependencies'
        onClick={event => {
          event.preventDefault()
          dispatch({
            type: 'UPDATE',
            payload: { list: !list },
          })
        }}
        hotkey={`${windowsUtils.symb} + b`}
        refButton={refButton}
      >
        Add dependencies
      </Button>
    </div>
  )
}

Dependency.propTypes = {
  refButton: PropTypes.oneOfType([
    PropTypes.func,
    PropTypes.shape({ current: PropTypes.instanceOf(Element) }),
  ]).isRequired,
}

export default Dependency
