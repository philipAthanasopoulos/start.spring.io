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
import { toEntities } from '../homepage/example'
import { controllers, findLeftOut, isForAll, listNames } from './controllers'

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

// The controllers of one entity, or of all of them.
function ControllerOptions({ id, options, isOn, onChange, children }) {
  return (
    <div
      className='domain-options'
      role='group'
      aria-labelledby={`controllers-${id}`}
    >
      <span id={`controllers-${id}`}>Controllers</span>
      {options.map(controller => (
        <label
          key={controller.key}
          className='checkbox-label'
          htmlFor={`${controller.key}-${id}`}
        >
          <input
            type='checkbox'
            id={`${controller.key}-${id}`}
            className='input-checkbox'
            checked={isOn(controller.key)}
            onChange={event => onChange(controller, event.target.checked)}
          />
          {controller.text}
        </label>
      ))}
      {children}
    </div>
  )
}

ControllerOptions.defaultProps = {
  options: controllers,
  children: null,
}

ControllerOptions.propTypes = {
  id: PropTypes.string.isRequired,
  options: PropTypes.arrayOf(PropTypes.shape({ key: PropTypes.string })),
  isOn: PropTypes.func.isRequired,
  onChange: PropTypes.func.isRequired,
  children: PropTypes.node,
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
  const leftOut = findLeftOut(description, values)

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
        {get(values, 'controllersPerEntity') && (
          <ControllerOptions
            id={`${index}`}
            isOn={key => !!description[key]}
            onChange={(controller, value) =>
              dispatchInitializr({
                type: 'SET_CONTROLLER',
                payload: { controller, value, index },
              })
            }
          />
        )}
      </div>
      {leftOut.length > 0 && (
        <p className='page-note domain-note'>
          The GraphQL API leaves out the {leftOut.length > 1 ? 'links' : 'link'}{' '}
          to {listNames(leftOut)}, because{' '}
          {leftOut.length > 1 ? 'they have' : 'it has'} no GraphQL controller.
        </p>
      )}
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
    generateGraphQlController: PropTypes.bool,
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
  const isPerEntity = !!get(values, 'controllersPerEntity')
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
      {entities.length > 0 ? (
        <div className='domain-tools'>
          <ControllerOptions
            id='all'
            options={isPerEntity ? [] : controllers}
            isOn={key => isForAll(entities, key)}
            onChange={(controller, value) =>
              dispatchInitializr({
                type: 'SET_CONTROLLER',
                payload: { controller, value },
              })
            }
          >
            <label
              className='checkbox-label per-entity'
              htmlFor='controllers-per-entity'
            >
              <input
                type='checkbox'
                id='controllers-per-entity'
                className='input-checkbox'
                checked={isPerEntity}
                onChange={event =>
                  dispatchInitializr({
                    type: 'SET_CONTROLLERS_PER_ENTITY',
                    payload: { value: event.target.checked },
                  })
                }
              />
              Choose per entity
            </label>
          </ControllerOptions>
          <div className='domain-options'>
            <span aria-hidden>Classes</span>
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
            {problems.count > 0 && (
              <button
                type='button'
                className='problem-link'
                onClick={showProblem}
              >
                Show {count(problems.count, 'problem')}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className='domain-empty'>
          <h3>What does your app keep?</h3>
          <p className='page-note'>
            Customers, orders, books: name them, and Bootcrane writes the
            tables, the classes and the API.
          </p>
          <Button
            id='start-example'
            onClick={() =>
              dispatchInitializr({
                type: 'UPDATE',
                payload: toEntities({
                  cls: 'Author',
                  relation: 'ONE_TO_MANY',
                  third: true,
                  rest: true,
                  web: true,
                  graphQl: false,
                }),
              })
            }
          >
            Start with an example
          </Button>
        </div>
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
