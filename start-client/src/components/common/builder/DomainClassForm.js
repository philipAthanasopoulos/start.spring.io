import PropTypes from 'prop-types'
import React, { useContext, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import get from 'lodash/get'
import {
  BiKey,
  BiPlus,
  BiSearch,
  BiSolidKey,
  BiTrash,
  BiX,
} from 'react-icons/bi'
import { Control } from './index'
import { InitializrContext } from '../../reducer/Initializr'
import { findKey, isGenerated } from '../../utils/PrimaryKey'
import useRows from '../../utils/Rows'
import { Button } from '../form'
import ConfirmDialog from './ConfirmDialog'
import TypePicker from './TypePicker'
import findProblems from './problems'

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

// A name in the class box, with what is wrong with it below.
function NameInput({
  id,
  label,
  value,
  placeholder,
  problem,
  onChange,
  onEnter,
}) {
  return (
    <>
      <input
        type='text'
        id={id}
        className='input'
        aria-label={label}
        aria-invalid={!!problem}
        aria-describedby={problem ? `${id}-problem` : undefined}
        placeholder={placeholder}
        autoComplete='off'
        autoCapitalize='off'
        spellCheck='false'
        value={value}
        onChange={onChange}
        onKeyDown={event => {
          if (event.key !== 'Enter' || event.ctrlKey || event.metaKey) return
          // It would generate the project.
          event.preventDefault()
          if (!event.nativeEvent.isComposing) onEnter()
        }}
      />
      {problem && (
        <p id={`${id}-problem`} className='problem'>
          {problem}
        </p>
      )}
    </>
  )
}

NameInput.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  placeholder: PropTypes.string.isRequired,
  problem: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  onEnter: PropTypes.func.isRequired,
}

function Entity({ description, index, problems, hidden, onRename, onRemove }) {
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

  // Enter goes on to the next field, and makes it if there is none.
  const handleEnter = () => {
    const blank = description.fields.findIndex(({ fieldName }) => !fieldName)
    if (blank < 0) rows.add(handleAddField)
    else rows.list.current.children[blank].querySelector('input').focus()
  }

  const primaryKey = findKey(description.fields)

  const handleChooseKey = fieldIndex => {
    dispatchInitializr({
      type: 'UPDATE_DOMAIN_CLASS',
      payload: {
        index,
        field: 'fields',
        value: description.fields.map((field, i) => ({
          ...field,
          primaryKey: i === fieldIndex,
        })),
      },
    })
  }

  const describeKey = field => {
    if (field !== primaryKey) return 'Make this the primary key'
    return isGenerated(field)
      ? 'Primary key, filled in by the database'
      : 'Primary key, which you give to every new record yourself'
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
    <div
      className='domain-description'
      role='group'
      aria-label={description.className || 'New entity'}
      hidden={hidden}
    >
      <div
        className='domain-row domain-name'
        onFocus={() => {
          const { className } = description
          linkedName.current = isTaken(className) ? '' : className
        }}
      >
        <NameInput
          id={`input-domainClassName-${index}`}
          label='Entity name'
          value={description.className || ''}
          placeholder='Entity name, e.g. User'
          problem={problems.name}
          onChange={handleClassNameChange}
          onEnter={handleEnter}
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
            <button
              type='button'
              className='icon-button key-button'
              onClick={() => handleChooseKey(fieldIndex)}
              title={describeKey(field)}
              aria-label={`Primary key: ${field.fieldName || 'unnamed field'}`}
              aria-pressed={field === primaryKey}
            >
              {field === primaryKey ? <BiSolidKey /> : <BiKey />}
            </button>
            <NameInput
              id={`input-fieldName-${index}-${fieldIndex}`}
              label='Field name'
              value={field.fieldName || ''}
              placeholder='Field name, e.g. firstName'
              problem={problems.fields[fieldIndex]}
              onChange={event => handleFieldNameChange(event, fieldIndex)}
              onEnter={handleEnter}
            />
            <TypePicker
              id={`fieldType-${index}-${fieldIndex}`}
              value={field.classType || ''}
              onChange={value => handleFieldTypeChange(value, fieldIndex)}
            />
            {/* Without a primary key the project does not start. */}
            {field !== primaryKey && (
              <button
                type='button'
                className='icon-button'
                onClick={() => rows.remove(fieldIndex, handleRemoveField)}
                title='Remove field'
                aria-label={`Remove field ${field.fieldName}`}
              >
                <BiTrash />
              </button>
            )}
          </div>
        ))}
      </div>
      <div className='domain-more'>
        <Button id={`add-field-${index}`} onClick={handleEnter}>
          <BiPlus /> Add field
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
        primaryKey: PropTypes.bool,
      })
    ),
    generateRestController: PropTypes.bool,
    generateFrontendController: PropTypes.bool,
  }).isRequired,
  index: PropTypes.number.isRequired,
  problems: PropTypes.shape({
    name: PropTypes.string,
    fields: PropTypes.arrayOf(PropTypes.string),
  }).isRequired,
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

  const problems = findProblems(values)

  const showProblem = () => {
    // A search can hide it.
    flushSync(() => setSearch({ query: '', renamed: [] }))
    const input = document.querySelector('.halves [aria-invalid=true]')
    input.focus({ preventScroll: true })
    input.scrollIntoView({ block: 'center' })
  }

  return (
    <Control
      text='Entities'
      action={
        <div className='domain-actions'>
          {isSearchable && (
            <div className='search'>
              <BiSearch />
              <input
                type='search'
                id='search-entities'
                className='input'
                aria-label='Search entities by name'
                placeholder='Search'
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
          )}
          <Button
            id='add-domain-class'
            onClick={() => rows.add(handleAddDomainClass)}
          >
            Add entity
          </Button>
        </div>
      }
    >
      <div className='domain-tools'>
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
        {problems.count > 0 && (
          <button type='button' className='problem-link' onClick={showProblem}>
            Show {count(problems.count, 'problem')}
          </button>
        )}
      </div>
      {entities.length === 0 && (
        <p className='page-note'>
          An entity is something your app keeps, like a customer or an order.
          Each one gets its own table.
        </p>
      )}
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
            problems={problems.entities[index]}
            hidden={!isFound(description)}
            onRename={name =>
              text && setSearch({ query, renamed: [...renamed, name] })
            }
            onRemove={() => setRemoving(index)}
          />
        ))}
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
