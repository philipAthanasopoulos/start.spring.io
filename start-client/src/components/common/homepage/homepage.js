import '../../../styles/home.scss'

import PropTypes from 'prop-types'
import React, { useContext, useRef, useState } from 'react'
import { Link } from 'react-router'

import Crane, { CraneFigure } from './Crane'
import Files from './Files'
import BoxOptions from '../form/BoxOptions'
import MarkedCode from '../layout/MarkedCode'
import crane from '../../../images/crane.svg'
import databases from '../builder/databases'
import { AppContext } from '../../reducer/App'
import { InitializrContext, hasSavedWork } from '../../reducer/Initializr'
import { isStill } from '../../utils/Rows'
import kinds, { hasArrow } from '../UmlGraph/kinds'
import { toEntities, toLinkCode, toNames, toSql } from './example'
import McpStage from '../builder/McpStage'
import { writeConnection } from '../builder/ConnectionPreview'

// «Marked» words come from the diagram and are highlighted on the sheet.
const entityCode = (cls, lombok, [, to, label]) => `@Entity${
  lombok ? '\n@Getter\n@Setter' : ''
}
public class «${cls}» {

  @Id
  @GeneratedValue
  private Long id;

  private String «name»;
  private String «email»;

  «@${label.replace(/ ./g, ([, letter]) => letter.toUpperCase())}»
  private ${to === '*' ? 'List<«Book»> «books»' : '«Book» «book»'};
${lombok ? '' : '\n  // getters and setters\n'}}`

const restCode = ({ cls, item, path, all }) => `@RestController
@RequestMapping("/api/«${path}»")
public class «${cls}»Controller {

  private final «${cls}»Service
      «${item}»Service;

  @GetMapping
  public List<«${cls}»>
      getAll«${all}»() {
    return «${item}»Service
        .getAll«${all}»();
  }

  // create, update, delete
}`

const viewCode = ({ item, path, all }) => `<h1>List of «${all}»</h1>

<table th:each="«${item}» : \${«${path}»}">
  <tr>
    <td><b>«name»: </b></td>
    <td th:text="\${«${item}».«name»}">
    </td>
  </tr>
  <tr>
    <td><b>«email»: </b></td>
    <td th:text="\${«${item}».«email»}">
    </td>
  </tr>
</table>`

function Panel({ title, open = true, lean, children }) {
  return (
    <div
      className={`fold fold-${lean} ${open ? '' : 'is-folded'}`}
      aria-hidden={!open}
    >
      <div className='fold-face'>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  )
}

Panel.propTypes = {
  title: PropTypes.string.isRequired,
  // eslint-disable-next-line react/require-default-props
  open: PropTypes.bool,
  lean: PropTypes.oneOf(['up', 'down']).isRequired,
  children: PropTypes.node.isRequired,
}

// Half a link, up to the crease. As in the builder, arrows point at the "many".
function UmlLine({ side, count, other, shown }) {
  const arrow = hasArrow([count, other], 0) ? 'has-arrow' : ''
  return (
    <span
      className={`uml-line uml-${side} ${arrow} ${shown ? '' : 'is-off'}`}
      aria-hidden='true'
    >
      <span>{count}</span>
    </span>
  )
}

UmlLine.propTypes = {
  side: PropTypes.oneOf(['before', 'after']).isRequired,
  count: PropTypes.string.isRequired,
  other: PropTypes.string.isRequired,
  shown: PropTypes.bool,
}

UmlLine.defaultProps = { shown: true }

// The kinds of link to choose from, each with its line as the diagram has it.
const links = Object.entries(kinds).map(([key, [from, to, text]]) => ({
  key,
  text,
  Icon: () => (
    <span className='uml-whole' aria-hidden='true'>
      <UmlLine side='after' count={from} other={to} />
      <UmlLine side='before' count={to} other={from} />
    </span>
  ),
}))

// One class with its half of the lines, and the code that its links add.
function UmlPanel({ name, fields, lean, open, before, after, goesOn, code }) {
  return (
    <div
      className={`fold fold-${lean} ${open ? '' : 'is-folded'}`}
      aria-hidden={!open}
    >
      <div className='fold-face'>
        <div className='uml-row'>
          {before}
          <div className='uml-class'>
            <strong>{name}</strong>
            <ul>
              {['id: Long', ...fields].map(field => (
                <li key={field}>- {field}</li>
              ))}
            </ul>
          </div>
          {after}
        </div>
        <div className={`uml-code ${goesOn ? 'has-line' : ''}`}>
          <MarkedCode key={code}>{code}</MarkedCode>
        </div>
      </div>
    </div>
  )
}

UmlPanel.defaultProps = {
  open: true,
  before: null,
  after: null,
  goesOn: false,
}

UmlPanel.propTypes = {
  name: PropTypes.string.isRequired,
  fields: PropTypes.arrayOf(PropTypes.string).isRequired,
  lean: PropTypes.oneOf(['up', 'down']).isRequired,
  open: PropTypes.bool,
  before: PropTypes.element,
  after: PropTypes.element,
  // On narrow screens, the line to the next class passes by the code.
  goesOn: PropTypes.bool,
  code: PropTypes.string.isRequired,
}

function Uml({ names, relation, onRelation, third, onThird, rest }) {
  const [from, to, label] = kinds[relation]
  const [book, publisher] = [toNames('Book'), toNames('Publisher')]
  const [firstCode, bookCode] = toLinkCode(names, relation, book, rest)
  const [thirdCode, publisherCode] = toLinkCode(
    book,
    'MANY_TO_ONE',
    publisher,
    rest
  )

  return (
    <section className='home-uml'>
      <div className='home-uml-text'>
        <h2>See it as a UML diagram</h2>
        <p>
          Link your classes. Bootcrane draws the line and writes the code at
          both ends.
        </p>
        <h3 id='home-link'>{names.cls} to Book</h3>
        <BoxOptions
          labelledBy='home-link'
          options={links}
          selected={relation}
          onChange={onRelation}
        />
        <label htmlFor='home-uml-third'>
          <input
            id='home-uml-third'
            type='checkbox'
            checked={third}
            onChange={e => onThird(e.target.checked)}
          />
          Link Book to a third class
        </label>
      </div>
      <div
        className='home-uml-sheet'
        role='group'
        aria-label={`UML class diagram. ${
          names.cls
        } to Book: ${label.toLowerCase()}.${
          third ? ' Book to Publisher: many to one.' : ''
        }`}
      >
        {/* With a new key, a line that changes is drawn again. */}
        <UmlPanel
          lean='down'
          name={names.cls}
          fields={['name: String', 'email: String']}
          after={
            <UmlLine key={relation} side='after' count={from} other={to} />
          }
          goesOn
          code={firstCode}
        />
        <UmlPanel
          lean='up'
          name='Book'
          fields={['title: String']}
          before={
            <UmlLine key={relation} side='before' count={to} other={from} />
          }
          after={<UmlLine side='after' count='*' other='1' shown={third} />}
          goesOn={third}
          code={third ? `${bookCode}\n\n${thirdCode}` : bookCode}
        />
        <UmlPanel
          lean='down'
          open={third}
          name='Publisher'
          fields={['city: String']}
          before={<UmlLine side='before' count='1' other='*' />}
          code={publisherCode}
        />
      </div>
    </section>
  )
}

Uml.propTypes = {
  names: PropTypes.shape({ cls: PropTypes.string }).isRequired,
  relation: PropTypes.oneOf(Object.keys(kinds)).isRequired,
  onRelation: PropTypes.func.isRequired,
  third: PropTypes.bool.isRequired,
  onThird: PropTypes.func.isRequired,
  rest: PropTypes.bool.isRequired,
}

function Homepage() {
  const [name, setName] = useState('Author')
  const [hint, setHint] = useState(true)
  const [rest, setRest] = useState(true)
  const [web, setWeb] = useState(true)
  const [lombok, setLombok] = useState(false)
  const [useDb, setUseDb] = useState(true)
  const [db, setDb] = useState(databases[0])
  const [relation, setRelation] = useState('ONE_TO_MANY')
  const [third, setThird] = useState(true)
  const [landed, setLanded] = useState(isStill)
  const slot = useRef(null)
  const sheet = useRef(null)
  const { dispatch: dispatchApp } = useContext(AppContext)
  const { dispatch } = useContext(InitializrContext)

  const names = toNames(name || 'Author')
  const { cls } = names

  const options = {
    cls,
    relation,
    rest,
    web,
  }
  const example = toEntities({ ...options, third })
  // The sheet only shows the first two classes.
  const drawn = toEntities({ ...options, third: false })
  const classes = example.domainClassDescriptions.map(({ className }) =>
    toNames(className)
  )
  const layers = [
    ['Entity', 'Holds the fields and links you drew.', c => [`${c.cls}.java`]],
    ['Repository', 'Loads and saves it.', c => [`${c.cls}Repository.java`]],
    ['Service', 'A place for your rules.', c => [`${c.cls}Service.java`]],
    rest && [
      'REST controller',
      'Endpoints that return JSON.',
      c => [`${c.cls}Controller.java`],
    ],
    web && [
      'Web controller',
      'Serves the pages below.',
      c => [`${c.cls}WebController.java`],
    ],
    web && [
      'Pages',
      'To list, view, add and edit.',
      c =>
        ['list', 'view', 'add', 'edit'].map(page => `${c.item}/${page}.html`),
    ],
  ].filter(Boolean)
  const generated = {
    ...example,
    domainClassDescriptions: example.domainClassDescriptions.map(one => ({
      ...one,
      useLombok: lombok,
    })),
    project: 'gradle-project',
    language: 'java',
    meta: { artifact: 'demo' },
  }

  const unfoldSheet = () =>
    sheet.current.scrollIntoView({ behavior: isStill() ? 'auto' : 'smooth' })

  // The builder goes on with this example, unless there is work to go on with.
  const start = () => {
    dispatchApp({ type: 'SET_TAB', payload: 'entities' })
    if (hasSavedWork()) return
    dispatch({ type: 'UPDATE', payload: example })
    if (lombok)
      dispatch({ type: 'TOGGLE_LOMBOK', payload: { useLombok: true } })
    if (useDb)
      dispatch({ type: 'SELECT_DATABASE', payload: { database: db.key } })
  }

  return (
    <div className='home'>
      <header className='home-bar'>
        <span className='home-brand'>
          <img src={crane} alt='' width='36' height='36' />
          Bootcrane
        </span>
        <Link className='home-link' to='/app' onClick={start}>
          Start a project
        </Link>
      </header>

      <main>
        <section className='home-hero'>
          <h1>
            <span>Draw the classes.</span> <span>Unfold the project.</span>
          </h1>
          <div className='home-intro'>
            <p>
              Bootcrane turns your class diagram into a Spring Boot project,
              with the entities, services, controllers and pages already
              written.
            </p>
            <div className='home-actions'>
              <Link className='home-cta' to='/app' onClick={start}>
                Start a project
              </Link>
              <button type='button' className='home-link' onClick={unfoldSheet}>
                Unfold an example
              </button>
            </div>
          </div>
          <div className='home-crane' ref={slot}>
            {isStill() && <CraneFigure open={0} />}
          </div>
        </section>
        {!isStill() && <Crane slot={slot} sheet={sheet} onLand={setLanded} />}

        <section
          ref={sheet}
          className={`home-sheet ${useDb ? 'has-flap' : ''} ${
            landed ? '' : 'is-flat'
          }`}
          aria-label='Try it with an example'
          // The sheet is only drawn once the crane has unfolded into it.
          onFocus={() => landed || unfoldSheet()}
        >
          <Panel title='Your classes' lean='down'>
            <div className='home-diagram'>
              <div className='home-diagram-class'>
                {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
                <label htmlFor='home-class-name'>
                  Class name
                  {hint && (
                    <span className='home-hint' aria-hidden='true'>
                      Click to rename
                    </span>
                  )}
                </label>
                <input
                  id='home-class-name'
                  value={name}
                  maxLength={12}
                  autoComplete='off'
                  spellCheck='false'
                  onFocus={() => setHint(false)}
                  onChange={e =>
                    setName(
                      e.target.value
                        .replace(/[^A-Za-z0-9]/g, '')
                        .replace(/^[0-9]+/, '')
                    )
                  }
                />
                <ul>
                  <li>name: String</li>
                  <li>email: String</li>
                </ul>
              </div>
              <div className='home-diagram-line'>
                {kinds[relation][2].toLowerCase()}
              </div>
              <div className='home-diagram-class'>
                <strong>Book</strong>
                <ul>
                  <li>title: String</li>
                </ul>
              </div>
            </div>
            <fieldset>
              <legend>Generate with</legend>
              <label htmlFor='home-rest'>
                <input
                  id='home-rest'
                  type='checkbox'
                  checked={rest}
                  onChange={e => setRest(e.target.checked)}
                />
                REST controller
              </label>
              <label htmlFor='home-web'>
                <input
                  id='home-web'
                  type='checkbox'
                  checked={web}
                  onChange={e => setWeb(e.target.checked)}
                />
                Web controller
              </label>
              <label htmlFor='home-lombok'>
                <input
                  id='home-lombok'
                  type='checkbox'
                  checked={lombok}
                  onChange={e => setLombok(e.target.checked)}
                />
                Lombok
              </label>
              <label htmlFor='home-database'>
                <input
                  id='home-database'
                  type='checkbox'
                  checked={useDb}
                  onChange={e => setUseDb(e.target.checked)}
                />
                Database
              </label>
            </fieldset>
          </Panel>
          {/* A second row, which folds down from the first. */}
          <div className='home-flap'>
            <Panel title='Database' lean='down' open={useDb}>
              <span id='home-db' hidden>
                Database
              </span>
              <BoxOptions
                labelledBy='home-db'
                options={databases}
                selected={db.key}
                onChange={key =>
                  setDb(databases.find(option => option.key === key))
                }
              />
            </Panel>
            <Panel title='Tables' lean='up' open={useDb}>
              <MarkedCode>
                {`-- made on the first start\n${toSql(drawn, db.key)}`}
              </MarkedCode>
            </Panel>
            <Panel title='Connection' lean='down' open={useDb}>
              <p>
                Set these environment variables before you start the project:
              </p>
              <MarkedCode>
                {/* In short lines, so it does not break halfway a word. */}
                {writeConnection(db, 'demo').replace(
                  /URL=|\/\/|@|;/g,
                  '$&\n  '
                )}
              </MarkedCode>
              <p>Adds Spring Data JPA and the {db.text} driver:</p>
              <MarkedCode>
                {db.drivers.map(driver => `«${driver}»`).join('\n')}
              </MarkedCode>
            </Panel>
          </div>
          <Panel title='Entity' lean='up'>
            <MarkedCode>{entityCode(cls, lombok, kinds[relation])}</MarkedCode>
          </Panel>
          <Panel title='REST controller' lean='down' open={rest}>
            <MarkedCode>{restCode(names)}</MarkedCode>
          </Panel>
          <Panel title='Web page' lean={rest ? 'up' : 'down'} open={web}>
            <MarkedCode>{viewCode(names)}</MarkedCode>
          </Panel>
        </section>

        <Uml
          names={names}
          relation={relation}
          onRelation={setRelation}
          third={third}
          onThird={setThird}
          rest={rest}
        />

        {/* With another example, the files are others too. */}
        <Files
          key={JSON.stringify(generated)}
          layers={layers}
          classes={classes}
          values={generated}
        />

        <section className='home-mcp'>
          <div>
            <h2>Coming soon: ask your project in plain words</h2>
            <p>
              With an MCP server, assistants like Claude and Copilot will be
              able to work with the data in your project. Choose a tool to see
              how.
            </p>
          </div>
          <McpStage key={cls} entity={example.domainClassDescriptions[0]} />
        </section>

        <section className='home-steps'>
          <h2>From blank sheet to running app</h2>
          <ol>
            <li>
              <CraneFigure open={1} />
              <h3>Your domain in code</h3>
              <p>Entities, repositories and services, written for you.</p>
            </li>
            <li>
              <CraneFigure open={0.55} />
              <h3>Relationships mapped</h3>
              <p>The same links in the diagram and in the code.</p>
            </li>
            <li>
              <CraneFigure open={0.4} />
              <h3>Infrastructure in place</h3>
              <p>Drivers and settings included. Tables create themselves.</p>
            </li>
            <li>
              <CraneFigure open={0} />
              <h3>App up and running</h3>
              <p>A complete Spring Boot project that runs out of the box.</p>
            </li>
          </ol>
          <Link className='home-cta' to='/app' onClick={start}>
            Start a project
          </Link>
        </section>
      </main>

      <footer className='home-footer'>
        <p>&copy; 2026 Bootcrane</p>
        <p>
          Built while listening to{' '}
          <a href='https://www.youtube.com/watch?v=PqCloRZ8iTI&list=RDPqCloRZ8iTI'>
            @PizzaHotline
          </a>
        </p>
      </footer>
    </div>
  )
}

export default Homepage
