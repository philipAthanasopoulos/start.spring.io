import PropTypes from 'prop-types'
import React, { memo, useCallback, useContext, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import get from 'lodash/get'
import isEqual from 'lodash/isEqual'
import {
  BiFingerprint,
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
import { isInMongo } from './databases'
import { addDto, renameInDtos, renameLinked } from './dtos'
import useRows from '../../utils/Rows'
import { Button } from '../form'
import ConfirmDialog from './ConfirmDialog'
import DtoForm from './DtoForm'
import NameInput from './NameInput'
import SqlImport from './SqlImport'
import TypePicker from './TypePicker'
import findProblems from './problems'
import { toEntities } from '../homepage/example'
import {
  controllers,
  count,
  findLeftOut,
  hasController,
  isForAll,
  listNames,
} from './controllers'
import { needsRest } from '../frontend/frontend'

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

// The controllers of one entity, or of all of them. REST stays on for pages that
// get their records from it.
function ControllerOptions({
  id,
  options,
  isRestNeeded,
  isOn,
  onChange,
  children,
}) {
  const isFixed = key => isRestNeeded && key === 'generateRestController'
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
          title={isFixed(controller.key) ? 'Your pages need it' : undefined}
        >
          <input
            type='checkbox'
            id={`${controller.key}-${id}`}
            className='input-checkbox'
            checked={isOn(controller.key) || isFixed(controller.key)}
            disabled={isFixed(controller.key)}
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
  isRestNeeded: PropTypes.bool.isRequired,
  isOn: PropTypes.func.isRequired,
  onChange: PropTypes.func.isRequired,
  children: PropTypes.node,
}

// Only one that changes is drawn again, because an SQL schema can bring
// hundreds of them. So it gets the values that it only needs later in a ref.
const Entity = memo(function Entity({
  description,
  index,
  problems,
  leftOut,
  hidden,
  isPerEntity,
  isDocument,
  isRestNeeded,
  latest,
  dispatch: dispatchInitializr,
  onRename,
  onRemove,
}) {
  const rows = useRows()
  const dtoRows = useRows()
  const linkedName = useRef('')
  const linkedField = useRef('')
  const { dtos = [] } = description

  const isTaken = name =>
    get(latest.current, 'domainClassDescriptions', []).some(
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
        domainClassDescriptions: renameLinked(
          latest.current,
          linkedName.current,
          value
        ).map((entity, i) =>
          i === index ? { ...entity, className: value } : entity
        ),
        associationDescriptions: get(
          latest.current,
          'associationDescriptions',
          []
        ).map(link => ({
          ...link,
          firstClassName: rename(link.firstClassName),
          secondClassName: rename(link.secondClassName),
        })),
      },
    })
    linkedName.current = value
  }

  const updateDtos = value =>
    dispatchInitializr({
      type: 'UPDATE_DOMAIN_CLASS',
      payload: { index, field: 'dtos', value },
    })

  const isFieldTaken = (name, fieldIndex) =>
    description.fields.some(
      ({ fieldName }, i) => i !== fieldIndex && fieldName === name
    )

  const handleFieldNameChange = (event, fieldIndex) => {
    const { value } = event.target
    dispatchInitializr({
      type: 'UPDATE_FIELD',
      payload: {
        classIndex: index,
        fieldIndex,
        field: 'fieldName',
        value,
      },
    })
    // The DTOs take over the new name, and wait like the relationships.
    if (!linkedField.current || !value || isFieldTaken(value, fieldIndex))
      return
    const renamed = renameInDtos(description, linkedField.current, value)
    if (renamed !== description) updateDtos(renamed.dtos)
    linkedField.current = value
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

  const handleToggleUnique = ({ unique }, fieldIndex) => {
    dispatchInitializr({
      type: 'UPDATE_FIELD',
      payload: {
        classIndex: index,
        fieldIndex,
        field: 'unique',
        value: !unique,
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
    return isGenerated(field, isDocument)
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
          onClick={() => onRemove(index)}
          title='Remove entity'
          aria-label='Remove entity'
        >
          <BiX />
        </button>
      </div>
      <div ref={rows.list}>
        {description.fields.map((field, fieldIndex) => (
          <div
            key={fieldIndex}
            className='domain-row domain-field'
            onFocus={() => {
              const { fieldName } = field
              linkedField.current = isFieldTaken(fieldName, fieldIndex)
                ? ''
                : fieldName
            }}
          >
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
            {/* A primary key is unique already, and without one the project
                does not start. */}
            {field !== primaryKey && (
              <>
                <button
                  type='button'
                  className='icon-button unique-button'
                  onClick={() => handleToggleUnique(field, fieldIndex)}
                  title={
                    field.unique
                      ? 'Unique: two records can’t have the same'
                      : 'Make this unique'
                  }
                  aria-label={`Unique: ${field.fieldName || 'unnamed field'}`}
                  aria-pressed={!!field.unique}
                >
                  <BiFingerprint />
                </button>
                <button
                  type='button'
                  className='icon-button'
                  onClick={() => rows.remove(fieldIndex, handleRemoveField)}
                  title='Remove field'
                  aria-label={`Remove field ${field.fieldName}`}
                >
                  <BiTrash />
                </button>
              </>
            )}
          </div>
        ))}
      </div>
      <div ref={dtoRows.list}>
        {dtos.map((dto, dtoIndex) => (
          <DtoForm
            key={dtoIndex}
            id={`${index}-${dtoIndex}`}
            entity={description}
            dto={dto}
            isOnly={dtos.length === 1}
            problems={problems.dtos[dtoIndex]}
            onChange={changes =>
              updateDtos(
                dtos.map(other =>
                  other === dto ? { ...dto, ...changes } : other
                )
              )
            }
            onRemove={() =>
              dtoRows.remove(dtoIndex, removed =>
                updateDtos(dtos.filter((_, i) => i !== removed))
              )
            }
          />
        ))}
      </div>
      <div className='domain-more'>
        <div>
          <Button id={`add-field-${index}`} onClick={handleEnter}>
            <BiPlus /> Add field
          </Button>
          {dtos.length < 2 && (
            <Button
              id={`add-dto-${index}`}
              onClick={() => dtoRows.add(() => updateDtos(addDto(dtos)))}
            >
              <BiPlus /> Add DTO
            </Button>
          )}
        </div>
        {isPerEntity && (
          <ControllerOptions
            id={`${index}`}
            isRestNeeded={isRestNeeded}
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
      {dtos.length > 0 && !hasController(description) && (
        <p className='page-note domain-note'>
          Controllers receive and return DTOs, and{' '}
          {description.className || 'this entity'} has none yet.
        </p>
      )}
      {leftOut.length > 0 && (
        <p className='page-note domain-note'>
          The GraphQL API leaves out the {leftOut.length > 1 ? 'links' : 'link'}{' '}
          to {listNames(leftOut)}, because{' '}
          {leftOut.length > 1 ? 'they have' : 'it has'} no GraphQL controller.
        </p>
      )}
    </div>
  )
},
isEqual)

Entity.propTypes = {
  description: PropTypes.shape({
    className: PropTypes.string,
    fields: PropTypes.arrayOf(
      PropTypes.shape({
        fieldName: PropTypes.string,
        classType: PropTypes.string,
        primaryKey: PropTypes.bool,
        unique: PropTypes.bool,
      })
    ),
    generateRestController: PropTypes.bool,
    generateFrontendController: PropTypes.bool,
    generateGraphQlController: PropTypes.bool,
    dtos: PropTypes.arrayOf(PropTypes.shape({ use: PropTypes.string })),
  }).isRequired,
  index: PropTypes.number.isRequired,
  problems: PropTypes.shape({
    name: PropTypes.string,
    fields: PropTypes.arrayOf(PropTypes.string),
    dtos: PropTypes.arrayOf(PropTypes.shape({ name: PropTypes.string })),
  }).isRequired,
  leftOut: PropTypes.arrayOf(PropTypes.string).isRequired,
  hidden: PropTypes.bool.isRequired,
  isPerEntity: PropTypes.bool.isRequired,
  isDocument: PropTypes.bool.isRequired,
  isRestNeeded: PropTypes.bool.isRequired,
  latest: PropTypes.shape({ current: PropTypes.shape({}) }).isRequired,
  dispatch: PropTypes.func.isRequired,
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

  const handleRename = useCallback(
    name =>
      setSearch(search =>
        search.query.trim()
          ? { ...search, renamed: [...search.renamed, name] }
          : search
      ),
    []
  )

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
          {entities.length > 0 && (
            <SqlImport
              id='upload-sql'
              onImport={() => setSearch({ query: '', renamed: [] })}
            >
              Upload SQL
            </SqlImport>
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
            isRestNeeded={entities.every(entity => needsRest(entity, values))}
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
          <div className='domain-starts'>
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
            <SqlImport id='start-sql'>Upload your SQL schema</SqlImport>
          </div>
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
            leftOut={findLeftOut(description, values)}
            hidden={!isFound(description)}
            isPerEntity={isPerEntity}
            isDocument={isInMongo(description, values)}
            isRestNeeded={needsRest(description, values)}
            latest={latest}
            dispatch={dispatchInitializr}
            onRename={handleRename}
            onRemove={setRemoving}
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
