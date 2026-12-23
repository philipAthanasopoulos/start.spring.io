import PropTypes from 'prop-types'
import React, { useContext, useRef, useState } from 'react'
import get from 'lodash/get'
import { BiSearch, BiTrash, BiX } from 'react-icons/bi'
import { Control, FieldInput } from './index'
import { InitializrContext } from '../../reducer/Initializr'
import useRows from '../../utils/Rows'
import { Button } from '../form'
import ConfirmDialog from './ConfirmDialog'
import TypePicker from './TypePicker'

const count = (number, noun) => `${number} ${noun}${number === 1 ? '' : 's'}`

// What is lost with an entity.
const describeLoss = ({ className, fields }, associations) => {
  const links = associations.filter(
    ({ firstClassName, secondClassName }) =>
      className && [firstClassName, secondClassName].includes(className)
  ).length
  const parts = [
    fields.length > 0 && count(fields.length, 'field'),
    links > 0 && count(links, 'relationship'),
  ].filter(Boolean)
  return parts.length > 0
    ? `This also removes its ${parts.join(' and ')}.`
    : 'It has no fields or relationships.'
}

function Entity({ description, index, hidden, onRename, onRemove }) {
  const { values, dispatch: dispatchInitializr } = useContext(InitializrContext)
  const rows = useRows()
  const linkedName = useRef('')

  const isTaken = name =>
    get(values, 'domainClassDescriptions', []).some(
      ({ className }, i) => i !== index && className === name
    )

  const handleClassNameChange = event => {
    const { value } = event.target
    dispatchInitializr({
      type: 'UPDATE_DOMAIN_CLASS',
      payload: { index, field: 'className', value },
    })
    onRename(value)
    // The relationships take over the new name. They wait while it is empty
    // or the same as another one, because then nothing tells them apart.
    if (!linkedName.current || !value || isTaken(value)) return
    const rename = name => (name === linkedName.current ? value : name)
    dispatchInitializr({
      type: 'UPDATE',
      payload: {
        associationDescriptions: get(values, 'associationDescriptions', []).map(
          link => ({
            ...link,
            firstClassName: rename(link.firstClassName),
            secondClassName: rename(link.secondClassName),
          })
        ),
      },
    })
    linkedName.current = value
  }

  const handleFieldNameChange = (event, fieldIndex) => {
    dispatchInitializr({
      type: 'UPDATE_FIELD',
      payload: {
        classIndex: index,
        fieldIndex,
        field: 'fieldName',
        value: event.target.value,
      },
    })
  }

  const handleFieldTypeChange = (value, fieldIndex) => {
    dispatchInitializr({
      type: 'UPDATE_FIELD',
      payload: {
        classIndex: index,
        fieldIndex,
        field: 'classType',
        value,
      },
    })
  }

  const handleRemoveField = fieldIndex => {
    dispatchInitializr({
      type: 'REMOVE_FIELD',
      payload: { classIndex: index, fieldIndex },
    })
  }

  const handleAddField = () => {
    dispatchInitializr({ type: 'ADD_FIELD', payload: { classIndex: index } })
  }

  const handleToggleRestController = event => {
    dispatchInitializr({
      type: 'TOGGLE_REST_CONTROLLER',
      payload: {
        index,
        value: event.target.checked,
      },
    })
  }

  const handleToggleFrontendController = event => {
    dispatchInitializr({
      type: 'TOGGLE_FRONTEND_CONTROLLER',
      payload: {
        index,
        value: event.target.checked,
      },
    })
  }

  return (
    <div className='domain-description' hidden={hidden}>
      <div
        className='domain-row domain-name'
        onFocus={() => {
          const { className } = description
          linkedName.current = isTaken(className) ? '' : className
        }}
      >
        <FieldInput
          id={`input-domainClassName-${index}`}
          value={description.className || ''}
          text='Name'
          placeholder='e.g. User'
          onChange={handleClassNameChange}
        />
        <button
          type='button'
          className='icon-button'
          onClick={onRemove}
          title='Remove entity'
          aria-label='Remove entity'
        >
          <BiX />
        </button>
      </div>
      <div ref={rows.list}>
        {description.fields.map((field, fieldIndex) => (
          <div key={fieldIndex} className='domain-row domain-field'>
            <FieldInput
              id={`input-fieldName-${index}-${fieldIndex}`}
              value={field.fieldName || ''}
              text='Field name'
              placeholder='e.g. firstName'
              onChange={event => handleFieldNameChange(event, fieldIndex)}
            />
            <TypePicker
              id={`fieldType-${index}-${fieldIndex}`}
              value={field.classType || ''}
              onChange={value => handleFieldTypeChange(value, fieldIndex)}
            />
            <button
              type='button'
              className='icon-button'
              onClick={() => rows.remove(fieldIndex, handleRemoveField)}
              title='Remove field'
              aria-label='Remove field'
            >
              <BiTrash />
            </button>
          </div>
        ))}
      </div>
      <div className='domain-more'>
        <Button
          id={`add-field-${index}`}
          onClick={() => rows.add(handleAddField)}
        >
          Add field
        </Button>
        <div className='domain-options'>
          <label
            className='checkbox-label'
            htmlFor={`generateRestController-${index}`}
          >
            <input
              type='checkbox'
              id={`generateRestController-${index}`}
              className='input-checkbox'
              checked={!!description.generateRestController}
              onChange={handleToggleRestController}
            />
            REST controller
          </label>
          <label
            className='checkbox-label'
            htmlFor={`generateFrontendController-${index}`}
          >
            <input
              type='checkbox'
              id={`generateFrontendController-${index}`}
              className='input-checkbox'
              checked={!!description.generateFrontendController}
              onChange={handleToggleFrontendController}
            />
            Web controller
          </label>
        </div>
      </div>
    </div>
  )
}

Entity.propTypes = {
  description: PropTypes.shape({
    className: PropTypes.string,
    fields: PropTypes.arrayOf(
      PropTypes.shape({
        fieldName: PropTypes.string,
        classType: PropTypes.string,
      })
    ),
    generateRestController: PropTypes.bool,
    generateFrontendController: PropTypes.bool,
  }).isRequired,
  index: PropTypes.number.isRequired,
  hidden: PropTypes.bool.isRequired,
  onRename: PropTypes.func.isRequired,
  onRemove: PropTypes.func.isRequired,
}

function DomainClassForm() {
  const { values, dispatch: dispatchInitializr } = useContext(InitializrContext)
  const [useLombok, setUseLombok] = useState(() => {
    return get(values, 'useLombok')
  })

  const entities = get(values, 'domainClassDescriptions', [])
  const rows = useRows()
  const [removing, setRemoving] = useState(null)
  // An entity that is renamed stays in view until the next search.
  const [{ query, renamed }, setSearch] = useState({ query: '', renamed: [] })
  const latest = useRef(values)
  latest.current = values

  const handleRemoveEntity = index => {
    // This runs once the entity has folded away, so the values can be newer.
    const { domainClassDescriptions, associationDescriptions } = latest.current
    const { className } = domainClassDescriptions[index]
    dispatchInitializr({ type: 'REMOVE_DOMAIN_CLASS', payload: { index } })
    // Its relationships go with it, unless another entity has the same name.
    if (
      !className ||
      domainClassDescriptions.some(
        (item, i) => i !== index && item.className === className
      )
    )
      return
    dispatchInitializr({
      type: 'UPDATE',
      payload: {
        associationDescriptions: associationDescriptions.filter(
          ({ firstClassName, secondClassName }) =>
            firstClassName !== className && secondClassName !== className
        ),
      },
    })
  }

  const handleToggleLombok = event => {
    const { checked } = event.target
    setUseLombok(checked)
    dispatchInitializr({
      type: 'TOGGLE_LOMBOK',
      payload: { useLombok: checked },
    })
  }

  const isSearchable = entities.length > 1
  const text = isSearchable ? query.trim().toLowerCase() : ''
  const isFound = ({ className }) =>
    !text ||
    renamed.includes(className) ||
    (className || '').toLowerCase().includes(text)

  const handleAddDomainClass = () => {
    // The new entity has no name yet, so a search would hide it.
    setSearch({ query: '', renamed: [] })
    dispatchInitializr({ type: 'ADD_DOMAIN_CLASS' })
  }

  return (
    <Control
      text='Entities'
      action={
        isSearchable && (
          <div className='search'>
            <BiSearch />
            <input
              type='search'
              id='search-entities'
              className='input'
              aria-label='Search entities by name'
              placeholder='Search by name'
              value={query}
              onChange={event =>
                setSearch({ query: event.target.value, renamed: [] })
              }
              onKeyDown={event => {
                // Enter would generate the project.
                if (event.key === 'Enter') event.preventDefault()
              }}
            />
          </div>
        )
      }
    >
      <p className='page-note search-note' role='status'>
        {!entities.some(isFound) &&
          text &&
          `No entity has “${query.trim()}” in its name.`}
      </p>
      <div ref={rows.list}>
        {entities.map((description, index) => (
          <Entity
            key={`description-${index}`}
            description={description}
            index={index}
            hidden={!isFound(description)}
            onRename={name =>
              text && setSearch({ query, renamed: [...renamed, name] })
            }
            onRemove={() => setRemoving(index)}
          />
        ))}
      </div>
      <div className='domain-footer'>
        <Button
          id='add-domain-class'
          onClick={() => rows.add(handleAddDomainClass)}
        >
          Add entity
        </Button>
        {entities.length > 0 && (
          <label className='checkbox-label' htmlFor='use-lombok-checkbox'>
            <input
              type='checkbox'
              id='use-lombok-checkbox'
              className='input-checkbox'
              checked={useLombok}
              onChange={handleToggleLombok}
            />
            Use Lombok
          </label>
        )}
      </div>
      {entities[removing] && (
        <ConfirmDialog
          title={`Remove ${entities[removing].className || 'this entity'}?`}
          text={describeLoss(
            entities[removing],
            get(values, 'associationDescriptions', [])
          )}
          action='Remove'
          onConfirm={() => rows.remove(removing, handleRemoveEntity)}
          onClose={() => setRemoving(null)}
        />
      )}
    </Control>
  )
}

export default DomainClassForm
