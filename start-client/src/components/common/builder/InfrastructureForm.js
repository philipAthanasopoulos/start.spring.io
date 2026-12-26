import PropTypes from 'prop-types'
import React, { useContext } from 'react'
import get from 'lodash/get'
import { FaAws } from 'react-icons/fa6'
import { LuCircleSlash, LuDatabaseBackup } from 'react-icons/lu'
import { SiGooglecloud } from 'react-icons/si'
import { VscAzure } from 'react-icons/vsc'

import BoxOptions from '../form/BoxOptions'
import Chips from '../form/Chips'
import Toggle from '../form/Toggle'
import ConnectionPreview from './ConnectionPreview'
import FieldSelect from './FieldSelect'
import databases, {
  caches,
  getCache,
  getCloud,
  getDatabase,
  getDatabaseVersion,
  getIdStrategy,
  getLocking,
  getMongodbVersion,
  hasCloudDatabase,
  hasMongo,
  hasSequences,
  isInMongo,
  isMongoAlone,
  isSqlOff,
  mongodb,
  otherDrivers,
} from './databases'
import Row from './Row'
import writeClasses from './writeClasses'
import { Control } from './index'
import { InitializrContext } from '../../reducer/Initializr'
import { Radio } from '../form'

const none = { key: 'NONE', text: 'None', Icon: LuCircleSlash }
const later = { disabled: true, hint: 'soon' }

// MongoDB only has the first two.
const locks = [
  { key: 'NONE', text: 'None' },
  { key: 'OPTIMISTIC', text: 'Optimistic' },
  { key: 'PESSIMISTIC', text: 'Pessimistic' },
]

const lockNotes = {
  NONE: 'When two people change the same record at once, one change can get lost.',
  OPTIMISTIC:
    'Every record gets a version. An update that sends an older version is refused, so nobody overwrites a change they have not seen.',
  PESSIMISTIC:
    'An update locks its record until it is done, and others wait for it. That only works in a transaction.',
}

const idStrategies = [
  { key: 'AUTO', text: 'Automatic' },
  { key: 'IDENTITY', text: 'Identity' },
  { key: 'SEQUENCE', text: 'Sequence' },
]

const getIdNote = (strategy, sqlName) =>
  ({
    AUTO: `Hibernate picks what fits ${sqlName}.`,
    IDENTITY: 'The id column counts up by itself.',
    SEQUENCE:
      'Each table has a sequence that hands out ids. After a restart it skips some.',
  }[strategy])

const getClouds = hasDatabase => [
  none,
  { key: 'AWS', text: 'AWS', Icon: FaAws, disabled: !hasDatabase },
  { key: 'AZURE', text: 'Azure', Icon: VscAzure, ...later },
  { key: 'GOOGLE_CLOUD', text: 'Google', Icon: SiGooglecloud, ...later },
]

const getCloudNote = (cloud, hasDatabase, hasMongodb) => {
  if (hasMongodb) return 'MongoDB can’t be set up on AWS yet.'
  if (!hasDatabase) return 'AWS needs PostgreSQL, MySQL or MariaDB.'
  return cloud === 'AWS'
    ? 'Adds Terraform files that set up the project and its database on AWS. They are free, but AWS charges you from the moment you run them: at least $60 a month.'
    : 'Choose one to get Terraform files, which set up the project and its database there.'
}

const getSqlNote = (isOff, isWaiting, otherNames) => {
  if (isOff) return 'All your entities are in MongoDB.'
  if (isWaiting) return 'Choose one for the entities that are not in MongoDB.'
  return otherNames && `${otherNames} was added on the Project tab.`
}

const getMongodbNote = (isOff, hasEntities, sqlName) => {
  if (isOff)
    return 'Take one out to use an SQL database too. Linked entities stay together.'
  return hasEntities
    ? `The others are in ${sqlName}. Linked entities stay together.`
    : `Your entities will be in ${sqlName}, until you choose the ones for MongoDB here.`
}

function Version({ id, database, value, onChange }) {
  return (
    <div className='box-options'>
      <FieldSelect
        id={id}
        text={`${database.text} version`}
        value={value}
        options={database.versions.map(key => ({ key, text: key }))}
        Icon={database.Icon}
        color={database.color}
        onChange={onChange}
      />
    </div>
  )
}

Version.propTypes = {
  id: PropTypes.string.isRequired,
  database: PropTypes.shape({
    text: PropTypes.string,
    versions: PropTypes.arrayOf(PropTypes.string),
    Icon: PropTypes.elementType,
    color: PropTypes.string,
  }).isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
}

// The entity and all that are linked to it, also through others. A link can't
// go from one database to another.
const findLinked = (name, links) => {
  const found = new Set([name])
  // Also goes over the ones that are added on the way.
  found.forEach(each =>
    links.forEach(({ firstClassName, secondClassName, assotiationType }) => {
      if (assotiationType && [firstClassName, secondClassName].includes(each))
        found.add(firstClassName).add(secondClassName)
    })
  )
  return found
}

function InfrastructureForm() {
  const { values, dispatch } = useContext(InitializrContext)
  // Drivers can also be added and removed on the Project tab.
  const dependencies = get(values, 'dependencies', [])
  const selected = getDatabase(values)
  const version = getDatabaseVersion(values)
  const others = dependencies.filter(id => otherDrivers[id])
  const otherNames = others.map(id => otherDrivers[id]).join(' and ')
  const isSql = !!selected || others.length > 0
  const mongodbVersion = getMongodbVersion(values)
  const isAlone = isMongoAlone(values)
  const isOff = isSqlOff(values)
  // JPA without a driver, which gets the entities that are not in MongoDB
  const isWaiting = hasMongo(values) && !isAlone && !isSql
  const sqlName = get(selected, 'text') || otherNames || 'your SQL database'

  const entities = get(values, 'domainClassDescriptions', [])
  const names = [
    ...new Set(entities.map(({ className }) => className).filter(Boolean)),
  ]
  const inMongodb = entities
    .filter(entity => isInMongo(entity, values))
    .map(({ className }) => className)

  const locking = getLocking(values)
  const idStrategy = getIdStrategy(values)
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

  const setInMongodb = (name, isOn) => {
    const moved = findLinked(name, get(values, 'associationDescriptions', []))
    update({
      domainClassDescriptions: entities.map(entity =>
        moved.has(entity.className)
          ? { ...entity, database: isOn ? 'MONGODB' : undefined }
          : {
              ...entity,
              database: isInMongo(entity, values) ? 'MONGODB' : undefined,
            }
      ),
    })
    // Without it, MongoDB has all entities.
    if (!isOn) dispatch({ type: 'ADD_DEPENDENCY', payload: { id: 'data-jpa' } })
  }

  const lockingRow = (
    <Row id='locking' text='Locking' note={lockNotes[locking]}>
      <Radio
        labelledBy='locking'
        options={isSql ? locks : locks.slice(0, 2)}
        selected={locking}
        onChange={key => update({ locking: key })}
      />
    </Row>
  )

  return (
    <Control text='Infrastructure'>
      <div className='project'>
        <div>
          <Row
            isGroup
            id='database'
            text='SQL database'
            note={getSqlNote(isOff, isWaiting, otherNames)}
          >
            <BoxOptions
              labelledBy='database'
              options={[
                none,
                ...databases.map(item => ({ ...item, disabled: isOff })),
              ]}
              selected={get(
                selected,
                'key',
                isSql || isWaiting ? null : none.key
              )}
              onChange={choose}
            />
            {version && (
              <Version
                id='database-version'
                database={selected}
                value={version}
                onChange={key => update({ databaseVersion: key })}
              />
            )}
          </Row>
          <Row
            isGroup
            id='nosql'
            text='NoSQL database'
            note={
              isAlone && !isOff ? 'All your entities will be in MongoDB.' : ''
            }
          >
            <BoxOptions
              labelledBy='nosql'
              options={[none, mongodb]}
              selected={hasMongo(values) ? mongodb.key : none.key}
              onChange={key =>
                dispatch({
                  type:
                    key === none.key ? 'REMOVE_DEPENDENCY' : 'ADD_DEPENDENCY',
                  payload: { id: mongodb.key },
                })
              }
            />
            {mongodbVersion && (
              <Version
                id='mongodb-version'
                database={mongodb}
                value={mongodbVersion}
                onChange={key => update({ mongodbVersion: key })}
              />
            )}
            {mongodbVersion && (!isAlone || isOff) && (
              <Row
                id='in-mongodb'
                text='In MongoDB'
                note={getMongodbNote(isOff, names.length > 0, sqlName)}
              >
                <Chips
                  labelledBy='in-mongodb'
                  options={names.map(name => ({ key: name, text: name }))}
                  chosen={inMongodb}
                  onChange={setInMongodb}
                />
              </Row>
            )}
          </Row>
          {isAlone && (
            <Row id='data-access' text='Data access' isGroup>
              {lockingRow}
            </Row>
          )}
          {isSql && (
            <Row id='data-access' text='Data access' isGroup>
              {inMongodb.length > 0 && (
                <p className='page-note'>
                  IDs, transactions, pessimistic locking and caching are for the
                  entities in {sqlName}.
                </p>
              )}
              <Row id='ids' text='IDs' note={getIdNote(idStrategy, sqlName)}>
                <Radio
                  labelledBy='ids'
                  options={
                    hasSequences(values)
                      ? idStrategies
                      : idStrategies.slice(0, 2)
                  }
                  selected={idStrategy}
                  onChange={key => update({ idStrategy: key })}
                />
              </Row>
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
              {lockingRow}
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
            note={getCloudNote(cloud, hasDatabase, hasMongo(values))}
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
          version={version}
          mongodbVersion={mongodbVersion}
          other={otherNames}
          project={get(values, 'project')}
          artifact={get(values, 'meta.artifact')}
          cache={cache}
          classes={writeClasses({
            ...values,
            isTransactional: isSql && isTransactional,
            locking,
            idStrategy,
            hasCache: isSql && !!cache,
          })}
          hasTerraform={cloud === 'AWS'}
        />
      </div>
    </Control>
  )
}

export default InfrastructureForm
