import '../../../styles/home.scss'

import PropTypes from 'prop-types'
import React, { useState } from 'react'
import { Link } from 'react-router'

import MarkedCode from '../layout/MarkedCode'
import crane from '../../../images/crane.svg'

// «Marked» words come from the diagram and are highlighted on the sheet.
const entityCode = (cls, lombok, [, annotation, , to]) => `@Entity${
  lombok ? '\n@Data' : ''
}
public class «${cls}» {

  @Id
  @GeneratedValue
  private Long id;

  private String «name»;
  private String «email»;

  «${annotation}»
  private ${to === '*' ? 'List<«Book»> «books»' : '«Book» «book»'};
${lombok ? '' : '\n  // getters and setters\n'}}`

const restCode = (cls, path) => `@RestController
@RequestMapping("/api/«${path}»")
public class «${cls}»Controller {

  private final «${cls}»Service service;

  @GetMapping
  public List<«${cls}»> findAll() {
    return service.findAll();
  }

  // create, update, delete
}`

const viewCode = (cls, path, item) => `<h1>«${cls}» list</h1>

<table>
  <tr th:each="«${item}» : \${«${path}»}">
    <td th:text="\${«${item}».«name»}">
    </td>
    <td th:text="\${«${item}».«email»}">
    </td>
  </tr>
</table>`

// Name, annotation, then how many there are at each end of the line.
const relations = [
  ['One to one', '@OneToOne', '1', '1'],
  ['One to many', '@OneToMany', '1', '*'],
  ['Many to one', '@ManyToOne', '*', '1'],
  ['Many to many', '@ManyToMany', '*', '*'],
]

// The drivers the generator adds, as listed in start-site's application.yml.
const databases = [
  ['PostgreSQL', 'org.postgresql:postgresql'],
  ['MySQL', 'com.mysql:mysql-connector-j'],
  ['MariaDB', 'org.mariadb.jdbc:mariadb-java-client'],
  ['Oracle', 'com.oracle.database.jdbc:ojdbc11'],
  ['SQL Server', 'com.microsoft.sqlserver:mssql-jdbc'],
  ['SQLite', 'org.xerial:sqlite-jdbc'],
]

function Panel({ title, open = true, lean, flap = null, children }) {
  return (
    <div
      className={`fold fold-${lean} ${open ? '' : 'is-folded'}`}
      aria-hidden={!open}
    >
      <div className='fold-face'>
        <h2>{title}</h2>
        {children}
      </div>
      {flap}
    </div>
  )
}

Panel.propTypes = {
  title: PropTypes.string.isRequired,
  // eslint-disable-next-line react/require-default-props
  open: PropTypes.bool,
  lean: PropTypes.oneOf(['up', 'down']).isRequired,
  // eslint-disable-next-line react/require-default-props
  flap: PropTypes.node,
  children: PropTypes.node.isRequired,
}

// Half a link, up to the crease. As in the builder, arrows point at the "many".
function UmlLine({ side, count, other, shown = true }) {
  const arrow = count === '*' && other === '1' ? 'has-arrow' : ''
  return (
    <span className={`uml-line uml-${side} ${arrow} ${shown ? '' : 'is-off'}`}>
      <span>{count}</span>
    </span>
  )
}

UmlLine.propTypes = {
  side: PropTypes.oneOf(['before', 'after']).isRequired,
  count: PropTypes.string.isRequired,
  other: PropTypes.string.isRequired,
  // eslint-disable-next-line react/require-default-props
  shown: PropTypes.bool,
}

function UmlClass({ name, fields }) {
  return (
    <div className='uml-class'>
      <strong>{name}</strong>
      <ul>
        {fields.map(field => (
          <li key={field}>- {field}</li>
        ))}
      </ul>
    </div>
  )
}

UmlClass.propTypes = {
  name: PropTypes.string.isRequired,
  fields: PropTypes.arrayOf(PropTypes.string).isRequired,
}

function Uml({ cls, relation, onRelation }) {
  const [third, setThird] = useState(true)
  const [label, , from, to] = relation

  return (
    <section className='home-uml'>
      <div className='home-uml-text'>
        <h2>See it as a UML diagram</h2>
        <p>
          Bootcrane draws your classes and the links between them, and redraws
          when you change something.
        </p>
        <fieldset>
          <legend>{cls} to Book</legend>
          {relations.map(option => (
            <label key={option[0]} htmlFor={`home-uml-${option[1]}`}>
              <input
                id={`home-uml-${option[1]}`}
                type='radio'
                name='home-uml'
                checked={relation === option}
                onChange={() => onRelation(option)}
              />
              {option[0]}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>Third class</legend>
          <label htmlFor='home-uml-third'>
            <input
              id='home-uml-third'
              type='checkbox'
              checked={third}
              onChange={e => setThird(e.target.checked)}
            />
            Publisher
          </label>
        </fieldset>
      </div>
      <div
        className='home-uml-sheet'
        role='img'
        aria-label={`UML class diagram. ${cls} to Book: ${label.toLowerCase()}.${
          third ? ' Book to Publisher: many to one.' : ''
        }`}
      >
        <div className='fold fold-down'>
          <div className='fold-face'>
            <UmlClass name={cls} fields={['name', 'email']} />
            <UmlLine side='after' count={from} other={to} />
          </div>
        </div>
        <div className='fold fold-up'>
          <div className='fold-face'>
            <UmlLine side='before' count={to} other={from} />
            <UmlClass name='Book' fields={['title']} />
            <UmlLine side='after' count='*' other='1' shown={third} />
          </div>
        </div>
        <div className={`fold fold-down ${third ? '' : 'is-folded'}`}>
          <div className='fold-face'>
            <UmlLine side='before' count='1' other='*' />
            <UmlClass name='Publisher' fields={['city']} />
          </div>
        </div>
      </div>
    </section>
  )
}

Uml.propTypes = {
  cls: PropTypes.string.isRequired,
  relation: PropTypes.arrayOf(PropTypes.string).isRequired,
  onRelation: PropTypes.func.isRequired,
}

function Requests({ item, path }) {
  const [open, setOpen] = useState(0)
  const requests = [
    [`Create 20 random ${path}`, `Done. I added 20 ${path} to your database.`],
    [`Get the latest ${item}`, 'Ada Lovelace, ada@example.com'],
    [`Delete the ${item} with id 5`, `Done. I deleted ${item} 5.`],
  ]

  return (
    <ul className='home-requests'>
      {requests.map(([request, reply], i) => (
        <li key={reply} className={open === i ? 'is-open' : ''}>
          <button
            type='button'
            aria-expanded={open === i}
            aria-controls={`home-reply-${i}`}
            onClick={() => setOpen(open === i ? -1 : i)}
          >
            {request}
          </button>
          <div id={`home-reply-${i}`} className='home-reply'>
            <p>{reply}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}

Requests.propTypes = {
  item: PropTypes.string.isRequired,
  path: PropTypes.string.isRequired,
}

function Homepage() {
  const [name, setName] = useState('Author')
  const [rest, setRest] = useState(true)
  const [web, setWeb] = useState(true)
  const [lombok, setLombok] = useState(false)
  const [useDb, setUseDb] = useState(true)
  const [db, setDb] = useState(databases[0])
  const [relation, setRelation] = useState(relations[1])

  const typed = name || 'Author'
  const cls = typed[0].toUpperCase() + typed.slice(1)
  const item = typed[0].toLowerCase() + typed.slice(1)
  const path = `${item}s`

  const files = [
    [`${cls}.java`, 'The entity, with the fields and links you drew.'],
    [`${cls}Repository.java`, 'Loads and saves it.'],
    [`${cls}Service.java`, 'A place for your business rules.'],
    rest && [`${cls}Controller.java`, 'REST endpoints that return JSON.'],
    web && [`${path}.html`, 'A Thymeleaf page you can open in the browser.'],
  ].filter(Boolean)

  return (
    <div className='home'>
      <header className='home-bar'>
        <span className='home-brand'>
          <img src={crane} alt='' width='36' height='36' />
          Bootcrane
        </span>
        <Link className='home-link' to='/app'>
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
            <Link className='home-cta' to='/app'>
              Start a project
            </Link>
          </div>
        </section>

        <section
          className={`home-sheet ${useDb ? 'has-flap' : ''}`}
          aria-label='Try it with an example'
        >
          <Panel
            title='Your classes'
            lean='down'
            flap={
              <div
                className={`home-flap ${useDb ? '' : 'is-shut'}`}
                aria-hidden={!useDb}
              >
                <div className='home-flap-face'>
                  <fieldset>
                    <legend>Database</legend>
                    {databases.map(option => (
                      <label key={option[0]} htmlFor={`home-db-${option[0]}`}>
                        <input
                          id={`home-db-${option[0]}`}
                          type='radio'
                          name='home-db'
                          checked={db === option}
                          onChange={() => setDb(option)}
                        />
                        {option[0]}
                      </label>
                    ))}
                  </fieldset>
                  <p>Adds Spring Data JPA and the {db[0]} driver:</p>
                  <MarkedCode>{`«${db[1]}»`}</MarkedCode>
                </div>
              </div>
            }
          >
            <div className='home-diagram'>
              <div className='home-diagram-class'>
                {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
                <label htmlFor='home-class-name'>Class name</label>
                <input
                  id='home-class-name'
                  value={name}
                  maxLength={12}
                  autoComplete='off'
                  spellCheck='false'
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
                {relation[0].toLowerCase()}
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
          <Panel title='Entity' lean='up'>
            <MarkedCode>{entityCode(cls, lombok, relation)}</MarkedCode>
          </Panel>
          <Panel title='REST controller' lean='down' open={rest}>
            <MarkedCode>{restCode(cls, path)}</MarkedCode>
          </Panel>
          <Panel title='Web page' lean={rest ? 'up' : 'down'} open={web}>
            <MarkedCode>{viewCode(cls, path, item)}</MarkedCode>
          </Panel>
        </section>
        <p className='home-sheet-note'>
          Rename the class, choose a database if you need one, or untick an
          option to fold it away. Highlighted words come from your choices.
        </p>

        <Uml cls={cls} relation={relation} onRelation={setRelation} />

        <section className='home-files'>
          <h2>What you get for each class</h2>
          <dl>
            {files.map(([file, purpose]) => (
              <div key={purpose}>
                <dt>{file}</dt>
                <dd>{purpose}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className='home-mcp'>
          <div>
            <h2>Coming soon: ask your project in plain words</h2>
            <p>
              We are adding an MCP server to Bootcrane. It will let assistants
              like Claude and Copilot work with the data in your project. Open a
              request to see the kind of reply you could get.
            </p>
          </div>
          <Requests item={item} path={path} />
        </section>

        <section className='home-steps'>
          <h2>From blank sheet to running app</h2>
          <ol>
            <li>
              <h3>Add your classes</h3>
              <p>Name each one, then give it fields and types.</p>
            </li>
            <li>
              <h3>Link them</h3>
              <p>
                Choose one to one, one to many or many to many. The diagram
                redraws as you go.
              </p>
            </li>
            <li>
              <h3>Pick a database, if you need one</h3>
              <p>
                There are six to choose from. Add any other Spring dependencies
                here too.
              </p>
            </li>
            <li>
              <h3>Download and run</h3>
              <p>Unzip the project and open it in your IDE.</p>
            </li>
          </ol>
          <Link className='home-cta' to='/app'>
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
