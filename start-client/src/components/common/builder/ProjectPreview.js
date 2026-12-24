import PropTypes from 'prop-types'
import React from 'react'

import MarkedCode from '../layout/MarkedCode'
import { hasController, hasGraphQl } from './controllers'
import { getCloud } from './databases'
import { hasTools, mcpServer } from './mcpTools'
import { getApplicationName, getPackageName } from '../../utils/ProjectNames'

const escape = text =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// What comes from the form is «marked».
const mark = text => (text ? `«${text.replace(/[«»]/g, '')}»` : '')

// '4.2.2.BUILD-SNAPSHOT' is written as '4.2.2-SNAPSHOT' in the build file.
const getVersion = boot =>
  boot
    .replace(/\.RELEASE$/, '')
    .replace(/\.(?:BUILD-)?(SNAPSHOT|M\d+|RC\d+)$/, '-$1')

const writeMaven = ({ boot, meta }) => `<parent>
  ...
  <version>${mark(getVersion(boot))}</version>
</parent>

<groupId>${mark(escape(meta.group))}</groupId>
<artifactId>${mark(escape(meta.artifact))}</artifactId>
${
  meta.packaging === 'war' ? `<packaging>${mark('war')}</packaging>\n` : ''
}${''}<name>${mark(escape(meta.name))}</name>
<description>${mark(escape(meta.description))}</description>

<java.version>${mark(meta.java)}</java.version>`

const writeGradle = ({ boot, meta }) => `plugins {
  id 'java'
${
  meta.packaging === 'war' ? `  id '${mark('war')}'\n` : ''
}${''}  id 'org.springframework.boot' version '${mark(getVersion(boot))}'
}

group = '${mark(meta.group)}'

java {
  toolchain {
    languageVersion = JavaLanguageVersion.of(${mark(meta.java)})
  }
}`

const writeKotlin = ({ boot, meta }) => `plugins {
  java
${
  meta.packaging === 'war' ? `  ${mark('war')}\n` : ''
}${''}  id("org.springframework.boot") version "${mark(getVersion(boot))}"
}

group = "${mark(meta.group)}"

java {
  toolchain {
    languageVersion = JavaLanguageVersion.of(${mark(meta.java)})
  }
}`

const buildFiles = {
  'maven-project': ['pom.xml', writeMaven],
  'gradle-project': ['build.gradle', writeGradle],
  'gradle-project-kotlin': ['build.gradle.kts', writeKotlin],
}

export const getBuildFile = project =>
  (buildFiles[project] || buildFiles['maven-project'])[0]

// The folders with the classes of the entities, five lines at most.
export const getFolders = ({
  architecture,
  dependencies = [],
  domainClassDescriptions = [],
  packageStructure,
}) => {
  const entities = domainClassDescriptions.filter(({ className }) => className)
  if (packageStructure === 'BY_ENTITY') {
    const names = entities.map(({ className }) => className.toLowerCase())
    return names.length > 5
      ? [...names.slice(0, 4), `... ${names.length - 4} more`]
      : names
  }
  const hasControllers = entities.some(hasController)
  return [
    hasControllers && 'controllers',
    entities.length > 0 && 'domain',
    dependencies.includes(mcpServer) &&
      entities.some(hasTools) &&
      'mcpServices',
    entities.length > 0 && 'repositories',
    hasControllers && architecture !== 'MVC' && 'services',
  ].filter(Boolean)
}

const writeFolders = (values, defaultPackage, buildFile) => {
  const { meta } = values
  const folder = getPackageName(meta.packageName, defaultPackage)
  return `src/main/java
  ${mark(folder.replace(/\./g, '/'))}
${getFolders(values)
  .map(name => `    ${name.startsWith('...') ? name : mark(name)}\n`)
  .join('')}    ${mark(getApplicationName(meta.name))}.java
${
  meta.packaging === 'war' ? `    ${mark('ServletInitializer')}.java\n` : ''
}src/main/resources
  application.properties
src/test/java
${hasGraphQl(values) ? `${mark('apollo-client')}\n` : ''}${''}${
    getCloud(values) === 'NONE' ? '' : `${mark('terraform')}\n`
  }${''}${mark(buildFile)}`
}

export default function ProjectPreview({ values, defaultPackage }) {
  const [buildFile, writeBuildFile] =
    buildFiles[values.project] || buildFiles['maven-project']
  return (
    <aside className='project-preview' aria-label='Preview of your project'>
      <section>
        <h3>{values.meta.artifact || 'project'}.zip</h3>
        <MarkedCode>
          {writeFolders(values, defaultPackage, buildFile)}
        </MarkedCode>
      </section>
      {/* The key makes another build file unfold in its place. */}
      <section key={buildFile}>
        <h3>{buildFile}</h3>
        <MarkedCode>{writeBuildFile(values)}</MarkedCode>
      </section>
    </aside>
  )
}

ProjectPreview.propTypes = {
  values: PropTypes.shape({
    project: PropTypes.string,
    boot: PropTypes.string,
    meta: PropTypes.shape({
      name: PropTypes.string,
      group: PropTypes.string,
      artifact: PropTypes.string,
      description: PropTypes.string,
      packageName: PropTypes.string,
      packaging: PropTypes.string,
      java: PropTypes.string,
    }),
  }).isRequired,
  defaultPackage: PropTypes.string.isRequired,
}
