import get from 'lodash/get'
import React, { useContext } from 'react'
import { Transition, TransitionGroup } from 'react-transition-group'
import { BiX } from 'react-icons/bi'

import { AppContext } from '../../reducer/App'
import { InitializrContext } from '../../reducer/Initializr'
import { isStill } from '../../utils/Rows'

const duration = 200

// Opens or closes sideways, so the ones behind it follow along.
const slide = direction => chip =>
  chip.animate(
    [
      { width: 0, marginRight: '-8px', paddingLeft: 0, opacity: 0 },
      { width: `${chip.offsetWidth}px`, marginRight: 0, opacity: 1 },
    ],
    {
      duration: isStill() ? 0 : duration,
      direction,
      easing: 'ease-out',
      fill: direction === 'reverse' ? 'forwards' : 'none',
    }
  )

function List() {
  const { values, dispatch } = useContext(InitializrContext)
  const { dependencies } = useContext(AppContext)
  // The list can hold one twice, or one the server no longer offers.
  const list = [...new Set(get(values, 'dependencies', []))]
    .map(id => dependencies.list.find(item => item.id === id))
    .filter(Boolean)
  return (
    <>
      <TransitionGroup component='ul'>
        {list.map(({ id, name, description, valid }) => (
          <Transition
            key={id}
            timeout={duration}
            onEnter={slide('normal')}
            onExit={slide('reverse')}
          >
            <li
              className={`dependency ${valid ? '' : 'is-invalid'}`}
              title={description}
            >
              {name}
              <button
                type='button'
                className='icon-button'
                title='Remove dependency'
                aria-label={`Remove ${name}`}
                onClick={() => {
                  dispatch({ type: 'REMOVE_DEPENDENCY', payload: { id } })
                  // Otherwise the saved database would add its driver again.
                  if (id === get(values, 'database')) {
                    dispatch({ type: 'UPDATE', payload: { database: '' } })
                    localStorage.removeItem('database')
                  }
                }}
              >
                <BiX />
              </button>
            </li>
          </Transition>
        ))}
      </TransitionGroup>
      {list
        .filter(({ valid }) => !valid)
        .map(({ id, name, message }) => (
          <p key={id} className='dependency-warning'>
            {name} is left out. {message}
          </p>
        ))}
    </>
  )
}

export default List
