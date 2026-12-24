import PropTypes from 'prop-types'
import React, { useContext } from 'react'
import get from 'lodash/get'
import { BiTrash } from 'react-icons/bi'
import { Control } from './index'
import { InitializrContext } from '../../reducer/Initializr'
import useRows from '../../utils/Rows'
import kinds, { hasArrow } from '../UmlGraph/kinds'
import { Button } from '../form'
import findProblems from './problems'

function End({ kind, end }) {
  return (
    <span
      className={`association-end ${
        kind && kind[end] === '*' ? 'is-many' : ''
      } ${kind && hasArrow(kind, end) ? 'has-arrow' : ''}`}
      aria-hidden
    >
      {kind && kind[end]}
    </span>
  )
}

End.defaultProps = { kind: null }

End.propTypes = {
  kind: PropTypes.arrayOf(PropTypes.string),
  end: PropTypes.number.isRequired,
}

function AssociationDescriptionsForm() {
  const { values, dispatch: dispatchInitializr } = useContext(InitializrContext)

  const associations = get(values, 'associationDescriptions', [])
  const rows = useRows()

  const handleAssociationChange = (index, field, value) => {
    dispatchInitializr({
      type: 'UPDATE_ASSOCIATION',
      payload: { index, field, value },
    })
  }

  const handleRemoveAssociation = index => {
    dispatchInitializr({
      type: 'REMOVE_ASSOCIATION',
      payload: { index },
    })
  }

  const handleAddAssociation = () => {
    dispatchInitializr({ type: 'ADD_ASSOCIATION' })
  }

  const names = get(values, 'domainClassDescriptions', []).map(
    ({ className }) => className
  )
  const classOptions = [...new Set(names)].filter(Boolean).map(name => (
    <option key={name} value={name}>
      {name}
    </option>
  ))

  const problems = findProblems(values).links

  return (
    <Control
      text='Relationships'
      action={
        (names.length > 0 || associations.length > 0) && (
          <Button
            id='add-association'
            onClick={() => rows.add(handleAddAssociation)}
          >
            Add relationship
          </Button>
        )
      }
    >
      <div ref={rows.list} className='association-list'>
        {associations.map((association, index) => {
          const { firstClassName, secondClassName, assotiationType } =
            association
          const kind = kinds[assotiationType]
          const isComplete =
            kind &&
            names.includes(firstClassName) &&
            names.includes(secondClassName)
          return (
            <div
              key={`association-${index}`}
              className={`association-row ${isComplete ? 'is-complete' : ''}`}
            >
              <select
                id={`select-firstClassName-${index}`}
                className='association-entity'
                aria-label='First entity'
                aria-invalid={!!problems[index]}
                aria-describedby={
                  problems[index] ? `association-problem-${index}` : undefined
                }
                value={firstClassName || ''}
                onChange={event =>
                  handleAssociationChange(
                    index,
                    'firstClassName',
                    event.target.value
                  )
                }
              >
                <option value=''>Entity</option>
                {classOptions}
              </select>
              {/* The line between them, as in the diagram. */}
              <div className='association-link'>
                <End kind={kind} end={0} />
                <select
                  name={`fieldType-${index}`}
                  aria-label='Relationship type'
                  value={assotiationType || ''}
                  onChange={event =>
                    handleAssociationChange(
                      index,
                      'assotiationType',
                      event.target.value
                    )
                  }
                >
                  <option value=''>Type</option>
                  {Object.entries(kinds).map(([key, [, , text]]) => (
                    <option key={key} value={key}>
                      {text}
                    </option>
                  ))}
                </select>
                <End kind={kind} end={1} />
              </div>
              <select
                id={`select-secondClassName-${index}`}
                className='association-entity'
                aria-label='Second entity'
                value={secondClassName || ''}
                onChange={event =>
                  handleAssociationChange(
                    index,
                    'secondClassName',
                    event.target.value
                  )
                }
              >
                <option value=''>Entity</option>
                {classOptions}
              </select>
              <button
                type='button'
                className='icon-button'
                onClick={() => rows.remove(index, handleRemoveAssociation)}
                title='Remove relationship'
                aria-label='Remove relationship'
              >
                <BiTrash />
              </button>
              {problems[index] && (
                <p id={`association-problem-${index}`} className='problem'>
                  {problems[index]}
                </p>
              )}
            </div>
          )
        })}
      </div>
      {associations.length === 0 && (
        <p className='page-note'>
          {names.length > 0
            ? 'Link your entities, like one customer to many orders.'
            : 'Relationships link your entities. Add an entity to start.'}
        </p>
      )}
    </Control>
  )
}

export default AssociationDescriptionsForm
