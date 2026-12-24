import PropTypes from 'prop-types'
import React, { useContext } from 'react'
import get from 'lodash/get'
import { FaAws } from 'react-icons/fa6'
import { LuCircleSlash } from 'react-icons/lu'
import { SiGooglecloud, SiTerraform } from 'react-icons/si'
import { VscAzure } from 'react-icons/vsc'

import BoxOptions from '../form/BoxOptions'
import ConnectionPreview from './ConnectionPreview'
import databases, {
  caches,
  getCache,
  getLocking,
  otherDrivers,
} from './databases'
import { Control } from './index'
import { InitializrContext } from '../../reducer/Initializr'
import { Radio } from '../form'

const kinds = [
  { key: 'sql', text: 'SQL' },
  { key: 'nosql', text: 'NoSQL (Soon)', disabled: true },
  { key: 'none', text: 'None' },
]

const locks = [
  { key: 'NONE', text: 'None' },
  { key: 'OPTIMISTIC', text: 'Optimistic' },
  { key: 'PESSIMISTIC', text: 'Pessimistic' },
]

const noCache = { key: 'none', text: 'None', Icon: LuCircleSlash }

const lockNotes = {
  NONE: 'When two people change the same record at once, one change can get lost.',
  OPTIMISTIC:
    'Every table gets a version. An update that sends an older version is refused, so nobody overwrites a change they have not seen.',
  PESSIMISTIC:
    'An update locks its record until it is done, and others wait for it. That only works in a transaction.',
}

const later = [
  {
    id: 'cloud',
    text: 'Cloud',
    options: [
      { key: 'aws', text: 'AWS', Icon: FaAws },
      { key: 'azure', text: 'Azure', Icon: VscAzure },
      { key: 'google-cloud', text: 'Google Cloud', Icon: SiGooglecloud },
      { key: 'terraform', text: 'Terraform', Icon: SiTerraform },
    ],
  },
]

function Row({ id, text, badge, note, children }) {
  return (
    <div className='control control-inline'>
      <span className='field-label'>
        <span id={id}>{text}</span>
        {badge && <span className='badge'>{badge}</span>}
      </span>
      <div className='infrastructure-options'>
        {children}
        {note && <p className='page-note'>{note}</p>}
      </div>
    </div>
  )
}

Row.defaultProps = { badge: '', note: '' }

Row.propTypes = {
  id: PropTypes.string.isRequired,
  text: PropTypes.string.isRequired,
  badge: PropTypes.string,
  note: PropTypes.string,
  children: PropTypes.node.isRequired,
}

function InfrastructureForm() {
  const { values, dispatch } = useContext(InitializrContext)
  // Drivers can also be added and removed on the Project tab.
  const dependencies = get(values, 'dependencies', [])
  const selected = databases.find(({ key }) => dependencies.includes(key))
  const others = dependencies.filter(id => otherDrivers[id])

  const locking = getLocking(values)
  const cache = getCache(values)
  const isLocked = locking === 'PESSIMISTIC'
  const isTransactional = isLocked || !!get(values, 'transactional')
  const update = payload => dispatch({ type: 'UPDATE', payload })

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
            {(selected || others.length > 0) && (
              <>
                <Row
                  id='transactions'
                  text='Transactions'
                  note={
                    isTransactional
                      ? 'Each service method is one transaction. If a part of it fails, none of it is saved.'
                      : 'Every save is on its own, also when a method makes several.'
                  }
                >
                  <Radio
                    labelledBy='transactions'
                    options={[
                      { key: 'off', text: 'Off', disabled: isLocked },
                      { key: 'on', text: 'On' },
                    ]}
                    selected={isTransactional ? 'on' : 'off'}
                    onChange={key => update({ transactional: key === 'on' })}
                  />
                </Row>
                <Row id='locking' text='Locking' note={lockNotes[locking]}>
                  <Radio
                    labelledBy='locking'
                    options={locks}
                    selected={locking}
                    onChange={key => update({ locking: key })}
                  />
                </Row>
                <Row
                  id='caching'
                  text='Caching'
                  note={get(cache, 'note', 'Every read asks the database.')}
                >
                  <BoxOptions
                    labelledBy='caching'
                    options={[noCache, ...caches]}
                    selected={get(cache, 'key', noCache.key)}
                    onChange={key =>
                      dispatch({
                        type: 'SELECT_CACHE',
                        payload: { cache: key === noCache.key ? '' : key },
                      })
                    }
                  />
                </Row>
              </>
            )}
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
          hasRedis={get(cache, 'key') === 'cache-redis'}
        />
      </div>
    </Control>
  )
}

export default InfrastructureForm
