import PropTypes from 'prop-types'
import React, { useContext } from 'react'
import { BiSolidKey, BiSolidLockAlt, BiTrash } from 'react-icons/bi'

import Chips from '../form/Chips'
import NameInput from './NameInput'
import { InitializrContext } from '../../reducer/Initializr'
import { findKey } from '../../utils/PrimaryKey'
import { getLocking } from './databases'
import {
  findUse,
  getChoices,
  getDtoFields,
  getDtoName,
  needsKey,
  uses,
} from './dtos'

// A DTO of an entity: another class in the same box, with some of its fields.
export default function DtoForm({
  id,
  entity,
  dto,
  isOnly,
  problems,
  onChange,
  onRemove,
}) {
  const { values } = useContext(InitializrContext)
  const { text, Icon } = findUse(dto)
  const name = getDtoName(entity, dto)
  const fields = getDtoFields(entity, dto, values)
  const key = findKey(entity.fields)?.fieldName
  const options = getChoices(entity, values).map(field => ({
    key: field,
    text: field,
    ...(field === key && {
      Icon: BiSolidKey,
      disabled: needsKey(entity, dto, values),
      hint: 'The primary key',
    }),
  }))
  const version =
    getLocking(values) === 'OPTIMISTIC'
      ? [
          {
            key: 'version',
            text: 'version',
            Icon: BiSolidLockAlt,
            disabled: true,
            hint: 'For optimistic locking',
          },
        ]
      : []
  return (
    <div className='domain-dto' role='group' aria-label={`DTO ${name}`}>
      <div className='domain-row'>
        <Icon />
        <NameInput
          id={`input-dtoName-${id}`}
          label='DTO name'
          value={name}
          placeholder='DTO name, e.g. UserDto'
          problem={problems.name}
          onChange={event => onChange({ name: event.target.value })}
          onEnter={() => {}}
        />
        {isOnly ? (
          <select
            id={`dto-use-${id}`}
            aria-label='What it is for'
            value={dto.use}
            onChange={event => onChange({ use: event.target.value })}
          >
            {uses.map(use => (
              <option key={use.key} value={use.key}>
                {use.text}
              </option>
            ))}
          </select>
        ) : (
          <span className='dto-use'>{text}</span>
        )}
        <button
          type='button'
          className='icon-button'
          onClick={onRemove}
          title='Remove DTO'
          aria-label={`Remove DTO ${name}`}
        >
          <BiTrash />
        </button>
      </div>
      <div className='dto-fields'>
        <span id={`dto-fields-${id}`} hidden>
          Fields of {name}
        </span>
        <Chips
          labelledBy={`dto-fields-${id}`}
          options={[...options, ...version]}
          chosen={[...fields, ...version.map(field => field.key)]}
          onChange={(field, isOn) =>
            onChange({
              fields: isOn
                ? [...fields, field]
                : fields.filter(other => other !== field),
            })
          }
          problemId={problems.fields ? `dto-problem-${id}` : undefined}
        />
        {problems.fields && (
          <p id={`dto-problem-${id}`} className='problem'>
            {problems.fields}
          </p>
        )}
      </div>
    </div>
  )
}

DtoForm.propTypes = {
  id: PropTypes.string.isRequired,
  entity: PropTypes.shape({
    className: PropTypes.string,
    fields: PropTypes.arrayOf(PropTypes.shape({ fieldName: PropTypes.string })),
  }).isRequired,
  dto: PropTypes.shape({
    name: PropTypes.string,
    use: PropTypes.string,
    fields: PropTypes.arrayOf(PropTypes.string),
  }).isRequired,
  // Without another one it can be for both directions.
  isOnly: PropTypes.bool.isRequired,
  problems: PropTypes.shape({
    name: PropTypes.string,
    fields: PropTypes.string,
  }),
  // Gets what is new.
  onChange: PropTypes.func.isRequired,
  onRemove: PropTypes.func.isRequired,
}

DtoForm.defaultProps = { problems: { name: '', fields: '' } }
