import '../../../styles/home.scss'

import PropTypes from 'prop-types'
import React, { useContext, useRef, useState } from 'react'
import { Link } from 'react-router'

import Cache from './Cache'
import Crane, { CraneFigure } from './Crane'
import Files from './Files'
import Import from './Import'
import Saves from './Saves'
import Uml from './Uml'
import BoxOptions from '../form/BoxOptions'
import MarkedCode from '../layout/MarkedCode'
import crane from '../../../images/crane.svg'
import databases, { mongodb } from '../builder/databases'
import { AppContext } from '../../reducer/App'
import { InitializrContext, hasSavedWork } from '../../reducer/Initializr'
import { isStill } from '../../utils/Rows'
import kinds from '../UmlGraph/kinds'
import { toCollections, toEntities, toGraphQl, toNames, toSql } from './example'
import McpStage from '../builder/McpStage'
import { writeConnection } from '../builder/ConnectionPreview'

// «Marked» words come from the diagram and are highlighted on the sheet.
const entityCode = (
  { cls, path },
  lombok,
  [, to, label],
  hasVersion,
  hasCache,
  isMongo
) => `${isMongo ? `@Document("«${path}»")` : '@Entity'}${
  lombok ? '\n@Getter\n@Setter' : ''
}${hasCache ? '\n@Cacheable' : ''}
public class «${cls}» {

  @Id${isMongo ? '' : '\n  @GeneratedValue'}
  private Long id;

  private String «name»;
  private String «email»;
${hasVersion ? '\n  @Version\n  private Long version;\n' : ''}
  «@${
    isMongo
      ? 'DocumentReference'
      : label.replace(/ ./g, ([, letter]) => letter.toUpperCase())
  }»
  private ${to === '*' ? 'List<«Book»> «books»' : '«Book» «book»'};
${lombok ? '' : '\n  // getters and setters\n'}}`

const restCode = (
  { cls, item, path, all },
  hasServices,
  hasDtos
) => `@RestController
@RequestMapping("/api/«${path}»")
public class «${cls}»Controller {

  private final «${cls}»${hasServices ? 'Service' : 'Repository'}
      «${item}»${hasServices ? 'Service' : 'Repository'};

  @GetMapping
  public List<«${cls}»${hasDtos ? 'Dto' : ''}>
      getAll«${all}»() {
    return ${
      hasServices
        ? `«${item}»Service\n        .getAll«${all}»()`
        : `«${item}»Repository\n        .findAll()`
    }${
  hasDtos
    ? `\n        .stream()\n        .map(«${cls}»Dto::from)\n        .toList()`
    : ''
};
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

const allDatabases = [...databases, mongodb]

function Panel({ title, open = true, lean, isBelow, children }) {
  return (
    <div
      className={`fold fold-${lean} ${open ? '' : 'is-folded'} ${
        isBelow ? 'is-below' : ''
      }`}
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
  // On the second row, because the first one is full
  // eslint-disable-next-line react/require-default-props
  isBelow: PropTypes.bool,
  children: PropTypes.node.isRequired,
}

function Homepage() {
  const [name, setName] = useState('Author')
  const [hint, setHint] = useState(true)
  const [rest, setRest] = useState(true)
  const [graphQl, setGraphQl] = useState(true)
  const [web, setWeb] = useState(true)
  const [hasDtos, setHasDtos] = useState(true)
  const [lombok, setLombok] = useState(false)
  const [useDb, setUseDb] = useState(true)
  const [db, setDb] = useState(databases[0])
  // Runs without a server of its own
  const [cache, setCache] = useState('cache-caffeine')
  const [relation, setRelation] = useState('ONE_TO_MANY')
  const [third, setThird] = useState(true)
  const [choices, setChoices] = useState({
    architecture: 'LAYERED',
    packageStructure: 'BY_LAYER',
    locking: 'OPTIMISTIC',
  })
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
    graphQl,
    hasDtos,
  }
  const choose = choice => setChoices({ ...choices, ...choice })
  const hasServices = choices.architecture === 'LAYERED'
  const isMongo = useDb && db === mongodb
  const hasVersion = choices.locking === 'OPTIMISTIC' && useDb
  const isFull = rest && web
  const example = toEntities({ ...options, third })
  // The sheet only shows the first two classes.
  const drawn = toEntities({ ...options, third: false })
  const classes = example.domainClassDescriptions.map(({ className }) =>
    toNames(className)
  )
  const layers = [
    {
      kind: 'Entity',
      purpose: 'Keys, fields and links, all mapped.',
      folder: 'domain',
      files: c => [`${c.cls}.java`],
    },
    {
      kind: 'Repository',
      purpose: `Spring Data ${isMongo ? 'MongoDB' : 'JPA'}, ready to query.`,
      folder: 'repositories',
      files: c => [`${c.cls}Repository.java`],
    },
    {
      kind: 'Service',
      purpose: 'CRUD done. Just add your rules.',
      folder: 'services',
      files: c => [`${c.cls}Service.java`],
      isLeftOut: !hasServices || !(rest || graphQl || web),
    },
    {
      kind: 'DTO',
      purpose: 'Records with just the fields you share.',
      folder: 'dtos',
      files: c => [`${c.cls}Dto.java`],
      isLeftOut: !hasDtos,
    },
    {
      kind: 'REST controller',
      purpose: 'Full CRUD, proper 404s included.',
      folder: 'controllers/api',
      files: c => [`${c.cls}Controller.java`],
      isLeftOut: !rest,
    },
    {
      kind: 'GraphQL controller',
      purpose: 'Every query and mutation, written.',
      folder: 'controllers/graphql',
      files: c => [`${c.cls}GraphQlController.java`],
      isLeftOut: !graphQl,
    },
    {
      kind: 'Web controller',
      purpose: 'Forms that work from day one.',
      folder: 'controllers/web',
      files: c => [`${c.cls}WebController.java`],
      isLeftOut: !web,
    },
    {
      kind: 'Pages',
      purpose: 'List, view, add, edit: all there.',
      folder: 'templates',
      files: c =>
        ['list', 'view', 'add', 'edit'].map(page => `${c.item}/${page}.html`),
      isPage: true,
      isLeftOut: !web,
    },
  ]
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
  const storage = isMongo ? [db.key] : [db.key, 'data-jpa', cache]
  const dependencies = useDb ? storage.filter(Boolean) : []

  const unfoldSheet = () =>
    sheet.current.scrollIntoView({ behavior: isStill() ? 'auto' : 'smooth' })

  const openEntities = () =>
    dispatchApp({ type: 'SET_TAB', payload: 'entities' })

  // The builder goes on with this example, unless there is work to go on with.
  const start = () => {
    openEntities()
    if (hasSavedWork()) return
    dispatch({ type: 'UPDATE', payload: { ...example, ...choices } })
    if (lombok)
      dispatch({ type: 'TOGGLE_LOMBOK', payload: { useLombok: true } })
    if (isMongo) dispatch({ type: 'ADD_DEPENDENCY', payload: { id: db.key } })
    else if (useDb) {
      dispatch({ type: 'SELECT_DATABASE', payload: { database: db.key } })
      dispatch({ type: 'SELECT_CACHE', payload: { cache } })
    }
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
              Bootcrane writes the whole Spring Boot app around your classes:
              REST and GraphQL APIs, web pages, SQL or MongoDB, caching, even
              the Terraform for AWS. You start at the part only you can write.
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
          className={`home-sheet ${
            useDb || (graphQl && isFull) ? 'has-flap' : ''
          } ${landed ? '' : 'is-flat'}`}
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
              <label htmlFor='home-graphql'>
                <input
                  id='home-graphql'
                  type='checkbox'
                  checked={graphQl}
                  onChange={e => setGraphQl(e.target.checked)}
                />
                GraphQL controller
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
              <label htmlFor='home-dtos'>
                <input
                  id='home-dtos'
                  type='checkbox'
                  checked={hasDtos}
                  onChange={e => setHasDtos(e.target.checked)}
                />
                DTOs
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
                options={allDatabases}
                selected={db.key}
                onChange={key =>
                  setDb(allDatabases.find(option => option.key === key))
                }
              />
            </Panel>
            <Panel
              title={isMongo ? 'Collections' : 'Tables'}
              lean='up'
              open={useDb}
            >
              <MarkedCode>
                {isMongo
                  ? `// created for you on the first save\n${toCollections(
                      drawn,
                      hasVersion
                    )}`
                  : `-- created for you on the first start\n${toSql(
                      drawn,
                      db.key,
                      hasVersion
                    )}`}
              </MarkedCode>
            </Panel>
            <Panel title='Connection' lean='down' open={useDb}>
              <p>
                {isMongo ? 'An environment variable' : 'Environment variables'},
                so passwords stay out of your code:
              </p>
              <MarkedCode>
                {/* In short lines, so it does not break halfway a word. */}
                {writeConnection(db, 'demo').replace(
                  /UR[LI]=|\/\/|@|;/g,
                  '$&\n  '
                )}
              </MarkedCode>
              <p>
                {isMongo
                  ? 'Spring Data MongoDB, included:'
                  : `Spring Data JPA and the ${db.text} driver, included:`}
              </p>
              <MarkedCode>
                {db.drivers.map(driver => `«${driver}»`).join('\n')}
              </MarkedCode>
            </Panel>
          </div>
          <Panel title='Entity' lean='up'>
            <MarkedCode>
              {entityCode(
                names,
                lombok,
                kinds[relation],
                hasVersion,
                useDb && !isMongo && cache,
                isMongo
              )}
            </MarkedCode>
          </Panel>
          <Panel title='REST controller' lean='down' open={rest}>
            <MarkedCode>{restCode(names, hasServices, hasDtos)}</MarkedCode>
          </Panel>
          <Panel title='Web page' lean={rest ? 'up' : 'down'} open={web}>
            <MarkedCode>{viewCode(names)}</MarkedCode>
          </Panel>
          <Panel
            title='GraphQL schema'
            lean={rest || web ? 'up' : 'down'}
            open={graphQl}
            isBelow={isFull}
          >
            <MarkedCode>
              {toGraphQl(names, relation, toNames('Book'), hasVersion)}
            </MarkedCode>
          </Panel>
        </section>

        <Uml
          names={names}
          relation={relation}
          onRelation={setRelation}
          third={third}
          onThird={setThird}
          rest={rest}
          isMongo={isMongo}
        />

        <Import rest={rest} isMongo={isMongo} onUpload={openEntities} />

        {/* With another example, the files are others too. */}
        <Files
          key={JSON.stringify([generated, useDb, db.key])}
          layers={layers}
          classes={classes}
          values={{ ...generated, ...choices, dependencies }}
          onChange={choose}
        />

        {!isMongo && <Cache cls={cls} cache={cache} onCache={setCache} />}

        <Saves
          entity={example.domainClassDescriptions[0]}
          path={names.path}
          locking={
            isMongo && choices.locking === 'PESSIMISTIC'
              ? 'NONE'
              : choices.locking
          }
          onLocking={locking => choose({ locking })}
          isMongo={isMongo}
        />

        <section className='home-mcp'>
          <div>
            <h2>Talk to your app from day one</h2>
            <p>
              Bootcrane builds an MCP server right into your project, so Claude,
              Copilot and others can work with your real data. You stay in
              charge of every tool they get. Go on, try one.
            </p>
          </div>
          <McpStage key={cls} entity={example.domainClassDescriptions[0]} />
        </section>

        <section className='home-steps'>
          <h2>From blank sheet to running app</h2>
          <ol>
            <li>
              <CraneFigure open={1} />
              <h3>Boilerplate: done</h3>
              <p>
                Entities, DTOs, repositories, services and controllers, in the
                structure your team likes.
              </p>
            </li>
            <li>
              <CraneFigure open={0.55} />
              <h3>One app, every client</h3>
              <p>
                REST, GraphQL, web pages and AI assistants, all from the same
                classes.
              </p>
            </li>
            <li>
              <CraneFigure open={0.4} />
              <h3>Ready for real users</h3>
              <p>
                Transactions, locking, and caching with Redis or Caffeine, all
                on Tomcat or Jetty. Just switch them on.
              </p>
            </li>
            <li>
              <CraneFigure open={0} />
              <h3>App up and running</h3>
              <p>
                It runs on your laptop today. The Terraform for AWS is already
                written.
              </p>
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
