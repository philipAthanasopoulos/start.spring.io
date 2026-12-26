import PropTypes from 'prop-types'
import React from 'react'

import MarkedCode from '../layout/MarkedCode'
import getTools from '../builder/mcpTools'
import { Radio } from '../form'

// MongoDB only has the first two.
const locks = [
  { key: 'NONE', text: 'None' },
  { key: 'OPTIMISTIC', text: 'Optimistic' },
  { key: 'PESSIMISTIC', text: 'Pessimistic' },
]

// Ann's save comes first. What both hear is what a generated project answers,
// also when they save at the very same moment.
const stories = {
  NONE: {
    ann: ['200 OK', 'All seems well, but the new name is gone.'],
    ben: ['200 OK', 'This save put the old name back.'],
    title: 'Ben saves too',
    code: () => '// no extra code',
  },
  OPTIMISTIC: {
    ann: ['200 OK', 'The new name is saved.'],
    ben: ['409 Conflict', 'The record just changed. Look again, then save.'],
    title: 'Ben is refused',
    code: () => '«@Version»\nprivate Long version;',
  },
  PESSIMISTIC: {
    ann: ['200 OK', 'The new name is saved.'],
    ben: ['200 OK', 'After a short wait, the new email is saved too.'],
    title: 'Ben waits, then saves',
    code: cls => `«@Lock»(LockModeType
    .PESSIMISTIC_WRITE)
// ...
Optional<«${cls}»>
    findByIdForUpdate(
    @Param("id") Long id);`,
  },
}

// On narrow screens, the line to the record passes by the reply.
function Reply({ lines: [status, text], goesOn }) {
  return (
    <div className={`uml-code ${goesOn ? 'has-line' : ''}`} aria-live='polite'>
      <strong>{status}</strong>
      <p>{text}</p>
    </div>
  )
}

Reply.defaultProps = { goesOn: false }

Reply.propTypes = {
  lines: PropTypes.arrayOf(PropTypes.string).isRequired,
  goesOn: PropTypes.bool,
}

// Two people save one record at once, and what is left of it.
export default function Saves({ entity, path, locking, onLocking, isMongo }) {
  const { className } = entity
  const { ann, ben, title, code } = stories[locking]
  const rowOf = operation =>
    getTools(entity).find(tool => tool.operation === operation).rows[0]
  const [[, id], [, oldName], [, oldEmail]] = rowOf('GET_BY_ID')
  const [, [, newName], [, newEmail]] = rowOf('CREATE')
  const isLost = locking === 'NONE'
  const request = (field, value) => (
    <MarkedCode>
      {`PATCH /api/${path}/${id}\n{ "${field}": "«${value}»" }`}
    </MarkedCode>
  )

  return (
    <section className='home-uml home-saves'>
      <div className='home-uml-text'>
        <h2>
          Two people save at once?
          <br />
          Covered.
        </h2>
        <p>
          Lost changes are the bug nobody notices until it’s too late. Pick a
          lock and you’re safe from them everywhere: REST, GraphQL, web pages
          and MCP.
        </p>
        <h3 id='home-locking'>Locking</h3>
        <Radio
          labelledBy='home-locking'
          options={isMongo ? locks.slice(0, 2) : locks}
          selected={locking}
          onChange={onLocking}
        />
      </div>
      {/* With a new key, a line is drawn again. */}
      <div className='home-uml-sheet'>
        <div className='fold fold-down'>
          <div className='fold-face'>
            <h3>Ann saves</h3>
            <div className='uml-row'>
              {request('name', newName)}
              <span key={locking} className='uml-line uml-after' />
            </div>
            <Reply lines={ann} goesOn />
          </div>
        </div>
        <div className='fold fold-up'>
          <div className='fold-face'>
            <h3>In the database</h3>
            <div className='uml-row'>
              <span
                key={`${locking}-first`}
                className='uml-line uml-before has-arrow'
              />
              <div className='uml-class'>
                <strong>
                  {className} {id}
                </strong>
                <ul>
                  <li>
                    {isLost && <del>{newName}</del>}
                    {isLost ? oldName : newName}
                  </li>
                  <li>{locking === 'OPTIMISTIC' ? oldEmail : newEmail}</li>
                </ul>
              </div>
              <span
                key={`${locking}-second`}
                className={`uml-line uml-after is-second ${
                  locking === 'OPTIMISTIC' ? 'is-refused' : 'has-arrow'
                }`}
              />
            </div>
            <div className='uml-code has-line'>
              <MarkedCode>{code(className)}</MarkedCode>
            </div>
          </div>
        </div>
        <div className='fold fold-down'>
          <div className='fold-face'>
            <h3>{title}</h3>
            <div className='uml-row'>
              <span key={locking} className='uml-line uml-before is-second' />
              {request('email', newEmail)}
            </div>
            <Reply lines={ben} />
          </div>
        </div>
      </div>
    </section>
  )
}

Saves.propTypes = {
  // eslint-disable-next-line react/forbid-prop-types
  entity: PropTypes.object.isRequired,
  path: PropTypes.string.isRequired,
  locking: PropTypes.oneOf(Object.keys(stories)).isRequired,
  onLocking: PropTypes.func.isRequired,
  isMongo: PropTypes.bool.isRequired,
}
