import PropTypes from 'prop-types'
import get from 'lodash/get'
import React, { useContext } from 'react'

import Control from './Control'
import FieldError from './FieldError'
import FieldInput from './FieldInput'
import FieldRadio from './FieldRadio'
import ProjectPreview from './ProjectPreview'
import Warnings from './Warnings'
import useWindowsUtils from '../../utils/WindowsUtils'
import { AppContext } from '../../reducer/App'
import { Dependency } from '../dependency'
import { InitializrContext } from '../../reducer/Initializr'

// The artifact also fills in the name, and with the group the package name.
const names = [
  { key: 'group', text: 'Group' },
  { key: 'artifact', text: 'Artifact' },
  { key: 'name', text: 'Name' },
  { key: 'packageName', text: 'Package name' },
  { key: 'description', text: 'Description' },
]

// What there is between a request and the database.
const architectures = [
  { key: 'MVC', text: 'Simple MVC (2 layers)' },
  { key: 'LAYERED', text: 'With services (3 layers)' },
]

// How the classes of the entities are divided over folders.
const structures = [
  { key: 'BY_LAYER', text: 'By layer (controllers, repositories)' },
  { key: 'BY_ENTITY', text: 'By entity (user, order)' },
]

function Fields({ refDependencies }) {
  useWindowsUtils()
  const { config, dispatch, dependencies } = useContext(AppContext)
  const {
    values,
    dispatch: dispatchInitializr,
    errors,
  } = useContext(InitializrContext)
  const update = args => {
    dispatchInitializr({ type: 'UPDATE', payload: args })
  }
  // Only Java is supported. Links made for other languages can be put right.
  const languages = get(config, 'lists.language', []).slice(0, 1)
  return (
    <div>
      <Warnings />
      <Control text='Project'>
        <div className='project'>
          <div>
            <div className='fields-group'>
              <FieldRadio
                id='input-project'
                value={get(values, 'project')}
                text='Build tool'
                options={get(config, 'lists.project')}
                onChange={value => {
                  update({ project: value })
                }}
              />
              {get(languages, '0.key') !== get(values, 'language') && (
                <FieldRadio
                  id='input-language'
                  value={get(values, 'language')}
                  text='Language'
                  options={languages}
                  onChange={value => {
                    update({ language: value })
                  }}
                />
              )}
              <FieldRadio
                id='input-boot'
                value={get(values, 'boot')}
                text='Spring Boot'
                error={get(errors, 'boot.value', '')}
                options={get(config, 'lists.boot')}
                onChange={value => {
                  dispatchInitializr({
                    type: 'UPDATE',
                    payload: { boot: value },
                    config: get(dependencies, 'list'),
                  })
                  dispatch({
                    type: 'UPDATE_DEPENDENCIES',
                    payload: { boot: value },
                  })
                }}
              />
              {get(errors, 'boot') && (
                <FieldError>
                  {`Spring Boot ${get(
                    errors,
                    'boot.value'
                  )} is not supported. Please select a valid version.`}
                </FieldError>
              )}
              <FieldRadio
                id='input-java'
                value={get(values, 'meta.java')}
                text='Java'
                options={get(config, 'lists.meta.java')}
                onChange={value => {
                  update({ meta: { java: value } })
                }}
              />
              <FieldRadio
                id='input-packaging'
                value={get(values, 'meta.packaging')}
                text='Packaging'
                options={get(config, 'lists.meta.packaging')}
                onChange={value => {
                  update({ meta: { packaging: value } })
                }}
              />
              <FieldRadio
                id='input-layers'
                value={get(values, 'architecture', 'LAYERED')}
                text='Layers'
                options={architectures}
                onChange={value => {
                  update({ architecture: value })
                }}
              />
              <FieldRadio
                id='input-structure'
                value={get(values, 'packageStructure', 'BY_LAYER')}
                text='Code structure'
                options={structures}
                onChange={value => {
                  update({ packageStructure: value })
                }}
              />
            </div>
            <div className='fields-group'>
              {names.map(({ key, text }) => (
                <FieldInput
                  key={key}
                  id={`input-${key}`}
                  value={get(values, `meta.${key}`)}
                  text={text}
                  onChange={event => {
                    update({ meta: { [key]: event.target.value } })
                  }}
                />
              ))}
            </div>
            <div className='fields-group'>
              <Dependency refButton={refDependencies} />
            </div>
          </div>
          <ProjectPreview
            values={values}
            defaultPackage={get(config, 'defaultValues.meta.packageName')}
          />
        </div>
      </Control>
    </div>
  )
}

Fields.propTypes = {
  refDependencies: PropTypes.shape({ current: PropTypes.instanceOf(Element) })
    .isRequired,
}

export default Fields
