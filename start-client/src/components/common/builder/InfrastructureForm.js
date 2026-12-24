import PropTypes from 'prop-types'
import React, { useContext } from 'react'
import get from 'lodash/get'
import { FaAws } from 'react-icons/fa6'
import { LuBraces, LuCircleSlash, LuDatabaseBackup } from 'react-icons/lu'
import { SiGooglecloud } from 'react-icons/si'
import { VscAzure } from 'react-icons/vsc'

import BoxOptions from '../form/BoxOptions'
import Toggle from '../form/Toggle'
import ConnectionPreview from './ConnectionPreview'
import databases, {
  caches,
  getCache,
  getCloud,
  getLocking,
  hasCloudDatabase,
  otherDrivers,
} from './databases'
import writeClasses from './writeClasses'
import { Control } from './index'
import { InitializrContext } from '../../reducer/Initializr'
import { Radio } from '../form'

const none = { key: 'NONE', text: 'None', Icon: LuCircleSlash }
const later = { disabled: true, hint: 'soon' }

const engines = [
  none,
  ...databases,
  { key: 'NOSQL', text: 'NoSQL', Icon: LuBraces, ...later },
]

const locks = [
  { key: 'NONE', text: 'None' },
  { key: 'OPTIMISTIC', text: 'Optimistic' },
  { key: 'PESSIMISTIC', text: 'Pessimistic' },
]

const lockNotes = {
  NONE: 'When two people change the same record at once, one change can get lost.',
  OPTIMISTIC:
    'Every table gets a version. An update that sends an older version is refused, so nobody overwrites a change they have not seen.',
  PESSIMISTIC:
    'An update locks its record until it is done, and others wait for it. That only works in a transaction.',
}

const getClouds = hasDatabase => [
  none,
  { key: 'AWS', text: 'AWS', Icon: FaAws, disabled: !hasDatabase },
  { key: 'AZURE', text: 'Azure', Icon: VscAzure, ...later },
  { key: 'GOOGLE_CLOUD', text: 'Google', Icon: SiGooglecloud, ...later },
]

const getCloudNote = (cloud, hasDatabase) => {
  if (!hasDatabase) return 'AWS needs PostgreSQL, MySQL or MariaDB.'
  return cloud === 'AWS'
    ? 'Adds Terraform files that set up the project and its database on AWS. They are free, but AWS charges you from the moment you run them: at least $60 a month.'
    : 'Choose one to get Terraform files, which set up the project and its database there.'
}

// A setting, or a group of them, beside its name
function Row({ id, text, note, isGroup, children }) {
  const Name = isGroup ? 'h3' : 'span'
  return (
    <div className={`control-inline ${isGroup ? 'infrastructure-group' : ''}`}>
      <Name id={id} className='field-label'>
        {text}
      </Name>
      <div className='infrastructure-options'>
        {children}
        {note && <p className='page-note'>{note}</p>}
      </div>
    </div>
  )
}

Row.defaultProps = { note: '', isGroup: false }

Row.propTypes = {
  id: PropTypes.string.isRequired,
  text: PropTypes.string.isRequired,
  note: PropTypes.string,
  isGroup: PropTypes.bool,
  children: PropTypes.node.isRequired,
}

function InfrastructureForm() {
  const { values, dispatch } = useContext(InitializrContext)
  // Drivers can also be added and removed on the Project tab.
  const dependencies = get(values, 'dependencies', [])
  const selected = databases.find(({ key }) => dependencies.includes(key))
  const others = dependencies.filter(id => otherDrivers[id])
  const otherNames = others.map(id => otherDrivers[id]).join(' and ')

  const locking = getLocking(values)
  const cache = getCache(values)
  const cloud = getCloud(values)
  const hasDatabase = hasCloudDatabase(values)
  const isLocked = locking === 'PESSIMISTIC'
  const isTransactional = isLocked || !!get(values, 'transactional')
  const update = payload => dispatch({ type: 'UPDATE', payload })

  const choose = key => {
    const database = key === none.key ? '' : key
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
          <Row
            isGroup
            id='database'
            text='Database'
            note={otherNames && `${otherNames} was added on the Project tab.`}
          >
            <BoxOptions
              labelledBy='database'
              options={engines}
              selected={get(selected, 'key', others.length ? null : none.key)}
              onChange={choose}
            />
          </Row>
          {(selected || others.length > 0) && (
            <Row id='data-access' text='Data access' isGroup>
              <Row
                id='transactions'
                text='Transactions'
                note={
                  isTransactional
                    ? `Each ${
                        get(values, 'architecture') === 'MVC'
                          ? 'controller'
                          : 'service'
                      } method is one transaction. If a part of it fails, none of it is saved.`
                    : 'Every save is on its own, also when a method makes several.'
                }
              >
                <Toggle
                  labelledBy='transactions'
                  checked={isTransactional}
                  disabled={isLocked}
                  onChange={transactional => update({ transactional })}
                  Icon={LuDatabaseBackup}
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
                <Radio
                  labelledBy='caching'
                  options={[none, ...caches]}
                  selected={get(cache, 'key', none.key)}
                  onChange={key =>
                    dispatch({
                      type: 'SELECT_CACHE',
                      payload: { cache: key === none.key ? '' : key },
                    })
                  }
                />
              </Row>
            </Row>
          )}
          <Row
            isGroup
            id='cloud'
            text='Cloud'
            note={getCloudNote(cloud, hasDatabase)}
          >
            <BoxOptions
              labelledBy='cloud'
              options={getClouds(hasDatabase)}
              selected={cloud}
              onChange={key => update({ cloud: key })}
            />
          </Row>
        </div>
        <ConnectionPreview
          database={selected}
          other={otherNames}
          project={get(values, 'project')}
          artifact={get(values, 'meta.artifact')}
          cache={cache}
          classes={
            selected || others.length > 0
              ? writeClasses({
                  ...values,
                  isTransactional,
                  locking,
                  hasCache: !!cache,
                })
              : []
          }
          hasTerraform={cloud === 'AWS'}
        />
      </div>
    </Control>
  )
}

export default InfrastructureForm
