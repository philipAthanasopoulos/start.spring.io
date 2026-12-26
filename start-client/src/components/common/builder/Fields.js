import PropTypes from 'prop-types'
import get from 'lodash/get'
import React, { useContext } from 'react'
import { FaJava } from 'react-icons/fa6'
import { LuCoffee, LuPackage } from 'react-icons/lu'
import {
  SiApachemaven,
  SiApachetomcat,
  SiEclipsejetty,
  SiGradle,
  SiSpringboot,
} from 'react-icons/si'

import Control from './Control'
import FieldInput from './FieldInput'
import FieldSelect from './FieldSelect'
import FolderOptions from '../form/FolderOptions'
import ProjectPreview from './ProjectPreview'
import Row from './Row'
import Warnings from './Warnings'
import useWindowsUtils from '../../utils/WindowsUtils'
import { AppContext } from '../../reducer/App'
import { Dependency } from '../dependency'
import { InitializrContext } from '../../reducer/Initializr'
import { getLayers, getStructure } from './folders'

// The artifact also fills in the name, and with the group the package name.
const names = [
  { key: 'group', text: 'Group' },
  { key: 'artifact', text: 'Artifact' },
  { key: 'name', text: 'Name' },
  { key: 'packageName', text: 'Package name' },
  { key: 'description', text: 'Description' },
]

// The ones that Spring Boot 4 can run in a project with Spring MVC. Undertow
// is only there in version 3, and Netty does not run Spring MVC.
const webServers = [
  { key: 'TOMCAT', text: 'Tomcat', Icon: SiApachetomcat, color: '#d1a41d' },
  { key: 'JETTY', text: 'Jetty', Icon: SiEclipsejetty, color: '#fc390e' },
]

// What there is between a request and the database.
const architectures = [
  { key: 'MVC', text: 'Simple MVC', hint: '2 layers' },
  { key: 'LAYERED', text: 'With services', hint: '3 layers' },
]

// How the classes of the entities are divided over folders.
const structures = [
  { key: 'BY_LAYER', text: 'By layer', hint: 'a folder per layer' },
  { key: 'BY_ENTITY', text: 'By entity', hint: 'a folder per entity' },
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
  const webServer =
    webServers.find(({ key }) => key === get(values, 'webServer')) ||
    webServers[0]
  const architecture = get(values, 'architecture', 'LAYERED')
  const packageStructure = get(values, 'packageStructure', 'BY_LAYER')
  const unknownBoot = get(errors, 'boot.value', '')
  return (
    <div>
      <Warnings />
      <Control text='Project'>
        <div className='project'>
          <div>
            <Row isGroup id='setup' text='Setup'>
              <div className='field-grid'>
                <FieldSelect
                  id='input-project'
                  value={get(values, 'project')}
                  text='Build tool'
                  Icon={
                    get(values, 'project') === 'maven-project'
                      ? SiApachemaven
                      : SiGradle
                  }
                  options={get(config, 'lists.project')}
                  onChange={value => {
                    update({ project: value })
                  }}
                />
                {get(languages, '0.key') !== get(values, 'language') && (
                  <FieldSelect
                    id='input-language'
                    value={get(values, 'language')}
                    text='Language'
                    Icon={LuCoffee}
                    options={languages}
                    onChange={value => {
                      update({ language: value })
                    }}
                  />
                )}
                <FieldSelect
                  id='input-boot'
                  value={unknownBoot || get(values, 'boot')}
                  text='Spring Boot'
                  Icon={SiSpringboot}
                  color='#6db33f'
                  problem={
                    unknownBoot &&
                    `Spring Boot ${unknownBoot} is not supported. Please select a valid version.`
                  }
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
                <FieldSelect
                  id='input-java'
                  value={get(values, 'meta.java')}
                  text='Java'
                  Icon={FaJava}
                  color='#e76f00'
                  options={get(config, 'lists.meta.java')}
                  onChange={value => {
                    update({ meta: { java: value } })
                  }}
                />
                <FieldSelect
                  id='input-packaging'
                  value={get(values, 'meta.packaging')}
                  text='Packaging'
                  Icon={LuPackage}
                  options={get(config, 'lists.meta.packaging')}
                  onChange={value => {
                    update({ meta: { packaging: value } })
                  }}
                />
                <FieldSelect
                  id='input-web-server'
                  value={webServer.key}
                  text='Web server'
                  Icon={webServer.Icon}
                  color={webServer.color}
                  options={webServers}
                  onChange={value => {
                    update({ webServer: value })
                  }}
                />
              </div>
            </Row>
            <Row isGroup id='input-layers' text='Layers'>
              <FolderOptions
                labelledBy='input-layers'
                options={architectures.map(option => ({
                  ...option,
                  items: getLayers({ ...values, architecture: option.key }),
                }))}
                selected={architecture}
                onChange={value => {
                  update({ architecture: value })
                }}
              />
            </Row>
            <Row isGroup id='input-structure' text='Code structure'>
              <FolderOptions
                labelledBy='input-structure'
                options={structures.map(option => ({
                  ...option,
                  items: getStructure({
                    ...values,
                    packageStructure: option.key,
                  }),
                }))}
                selected={packageStructure}
                onChange={value => {
                  update({ packageStructure: value })
                }}
              />
            </Row>
            <Row isGroup id='names' text='Names'>
              <div className='field-grid'>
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
            </Row>
            <Row isGroup id='dependencies' text='Dependencies'>
              <Dependency refButton={refDependencies} />
            </Row>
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
