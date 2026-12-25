import PropTypes from 'prop-types'
import React, { useEffect, useState } from 'react'
import { CopyToClipboard } from 'react-copy-to-clipboard'

import MarkedCode from '../layout/MarkedCode'
import { getBuildFile } from './ProjectPreview'
import { removeAccents } from '../../utils/ProjectNames'

const writeMaven = (library, scope) => {
  const [group, artifact] = library.split(':')
  return `<dependency>
  <groupId>«${group}»</groupId>
  <artifactId>«${artifact}»</artifactId>${
    scope === 'runtimeOnly' ? '\n  <scope>runtime</scope>' : ''
  }
</dependency>`
}

const writeLibrary = {
  'maven-project': writeMaven,
  'gradle-project': (library, scope) => `${scope} '«${library}»'`,
  'gradle-project-kotlin': (library, scope) => `${scope}("«${library}»")`,
}

// The generated application.properties reads these. What is «marked» depends
// on your own database.
const writeSettings = (url = '', username = '', password = '') =>
  [
    `JDBC_DATABASE_URL=${url}`,
    `JDBC_DATABASE_USERNAME=${username}`,
    `JDBC_DATABASE_PASSWORD=${password}`,
  ].join('\n')

export const writeConnection = (database, name, version) =>
  writeSettings(
    database.url(`«${name}»`, version),
    ...(database.isFile
      ? []
      : [`«${database.username || 'username'}»`, '«password»'])
  )

export function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return undefined
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])
  return (
    <CopyToClipboard text={text} onCopy={() => setCopied(true)}>
      <button type='button' className='button' id='copy-settings'>
        <span className='button-content' aria-live='polite'>
          {copied ? 'Copied' : 'Copy'}
        </span>
      </button>
    </CopyToClipboard>
  )
}

CopyButton.propTypes = { text: PropTypes.string.isRequired }

// A folded sheet with what the chosen database needs, and what it adds.
export default function ConnectionPreview({
  database,
  version,
  other,
  project,
  artifact,
  cache,
  classes,
  hasTerraform,
}) {
  const hasRedis = !!cache && cache.key === 'cache-redis'
  const write = writeLibrary[project] || writeMaven
  const changes = classes.map(({ name, code }) => (
    <section key={name}>
      <h3>{name}</h3>
      <MarkedCode>{code}</MarkedCode>
    </section>
  ))
  if (!database) {
    return (
      <aside className='project-preview is-needed' aria-live='polite'>
        <section>
          <h3>{other || 'No database yet'}</h3>
          <p>
            {other
              ? 'Added on the Project tab. Set these environment variables before you start the project.'
              : 'The project stores your entities, so it can only start once it has a database. Choose one here, or add a driver yourself later.'}
          </p>
          {other && <MarkedCode>{writeSettings()}</MarkedCode>}
        </section>
        {changes}
      </aside>
    )
  }
  const name = removeAccents(artifact || '').replace(/\W+/g, '_') || 'demo'
  const title = `${database.text} ${version}`.trim()
  const settings = [
    writeConnection(database, name, version),
    ...(hasRedis ? ['REDIS_URL=redis://«localhost:6379»'] : []),
  ].join('\n')
  return (
    <aside className='project-preview is-needed' aria-live='polite'>
      <section>
        <h3>Connect to {title}</h3>
        <p>
          {database.isFile
            ? `Set these environment variables before you start the project. It creates the file itself${
                hasRedis ? '.' : ', so there is nothing to install.'
              }`
            : 'Set these environment variables before you start the project. Change the highlighted parts to match your database.'}
        </p>
        <MarkedCode>{settings}</MarkedCode>
        <CopyButton text={settings.replace(/[«»]/g, '')} />
      </section>
      {version && (
        <section>
          <h3>compose.yaml</h3>
          <p>
            Runs {title} on your own computer, with the username and password
            above. You only need Docker
            {database.key === 'sqlserver' &&
              ', and HELP.md has the command that creates the database'}
            .
          </p>
          <MarkedCode>docker compose up -d</MarkedCode>
        </section>
      )}
      {/* The key makes the sheet of another database unfold in its place. */}
      <section key={database.key}>
        <h3>{getBuildFile(project)}</h3>
        <MarkedCode>
          {[
            ...database.drivers.map(library => write(library, 'runtimeOnly')),
            ...(cache ? cache.libraries : []).map(library =>
              write(library, 'implementation')
            ),
          ].join('\n')}
        </MarkedCode>
      </section>
      {changes}
      {hasTerraform && (
        <section>
          <h3>Deploy to AWS</h3>
          <p>
            Put your own IP address in terraform.tfvars, then run these in the
            project. HELP.md has all the steps, and how to delete it again.
          </p>
          <MarkedCode>
            {`terraform -chdir=«terraform» init
terraform -chdir=«terraform» apply`}
          </MarkedCode>
        </section>
      )}
    </aside>
  )
}

ConnectionPreview.defaultProps = {
  database: null,
  version: '',
  other: '',
  project: '',
  artifact: '',
  cache: null,
  classes: [],
  hasTerraform: false,
}

ConnectionPreview.propTypes = {
  database: PropTypes.shape({
    key: PropTypes.string,
    text: PropTypes.string,
    drivers: PropTypes.arrayOf(PropTypes.string),
    url: PropTypes.func,
    isFile: PropTypes.bool,
    username: PropTypes.string,
  }),
  version: PropTypes.string,
  other: PropTypes.string,
  project: PropTypes.string,
  artifact: PropTypes.string,
  cache: PropTypes.shape({
    key: PropTypes.string,
    libraries: PropTypes.arrayOf(PropTypes.string),
  }),
  classes: PropTypes.arrayOf(
    PropTypes.shape({ name: PropTypes.string, code: PropTypes.string })
  ),
  hasTerraform: PropTypes.bool,
}
