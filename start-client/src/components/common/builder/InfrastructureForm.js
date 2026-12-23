import PropTypes from 'prop-types'
import React, { useContext } from 'react'
import get from 'lodash/get'
import { FaAws } from 'react-icons/fa6'
import { LuCoffee } from 'react-icons/lu'
import { SiGooglecloud, SiRedis } from 'react-icons/si'
import { VscAzure } from 'react-icons/vsc'

import BoxOptions from '../form/BoxOptions'
import ConnectionPreview from './ConnectionPreview'
import databases, { otherDrivers } from './databases'
import { Control } from './index'
import { InitializrContext } from '../../reducer/Initializr'
import { Radio } from '../form'

const kinds = [
  { key: 'sql', text: 'SQL' },
  { key: 'nosql', text: 'NoSQL (Soon)', disabled: true },
  { key: 'none', text: 'None' },
]

const later = [
  {
    id: 'caching',
    text: 'Caching',
    options: [
      { key: 'redis', text: 'Redis', Icon: SiRedis },
      { key: 'caffeine', text: 'Caffeine', Icon: LuCoffee },
    ],
  },
  {
    id: 'cloud',
    text: 'Cloud',
    options: [
      { key: 'aws', text: 'AWS', Icon: FaAws },
      { key: 'azure', text: 'Azure', Icon: VscAzure },
      { key: 'google-cloud', text: 'Google Cloud', Icon: SiGooglecloud },
    ],
  },
]

function Row({ id, text, badge, children }) {
  return (
    <div className='control control-inline'>
      <span className='field-label'>
        <span id={id}>{text}</span>
        {badge && <span className='badge'>{badge}</span>}
      </span>
      <div className='infrastructure-options'>{children}</div>
    </div>
  )
}

Row.defaultProps = { badge: '' }

Row.propTypes = {
  id: PropTypes.string.isRequired,
  text: PropTypes.string.isRequired,
  badge: PropTypes.string,
  children: PropTypes.node.isRequired,
}

function InfrastructureForm() {
  const { values, dispatch } = useContext(InitializrContext)
  // Drivers can also be added and removed on the Project tab.
  const dependencies = get(values, 'dependencies', [])
  const selected = databases.find(({ key }) => dependencies.includes(key))
  const others = dependencies.filter(id => otherDrivers[id])

  const choose = database => {
    dispatch({ type: 'SELECT_DATABASE', payload: { database } })
    // Only a choice is saved, so without this the old one would come back.
    if (!database) {
      localStorage.removeItem('database')
      others.forEach(id =>
        dispatch({ type: 'REMOVE_DEPENDENCY', payload: { id } })
      )
    }
  }

  return (
    <Control text='Infrastructure'>
      <div className='project'>
        <div>
          <div className='fields-group'>
            <Row id='database' text='Database'>
              <Radio
                labelledBy='database'
                options={kinds}
                selected={selected || others.length ? 'sql' : 'none'}
                onChange={kind =>
                  choose(kind === 'sql' ? databases[0].key : '')
                }
              />
              <BoxOptions
                labelledBy='database-engine'
                options={databases}
                selected={get(selected, 'key')}
                onChange={choose}
              />
              <span id='database-engine' hidden>
                SQL database
              </span>
            </Row>
          </div>
          <div className='fields-group'>
            {later.map(({ id, text, options }) => (
              <Row key={id} id={id} text={text} badge='Soon'>
                <BoxOptions labelledBy={id} options={options} />
              </Row>
            ))}
          </div>
        </div>
        <ConnectionPreview
          database={selected}
          other={others.map(id => otherDrivers[id]).join(' and ')}
          project={get(values, 'project')}
          artifact={get(values, 'meta.artifact')}
        />
      </div>
    </Control>
  )
}

export default InfrastructureForm
