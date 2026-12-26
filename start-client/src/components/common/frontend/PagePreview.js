import PropTypes from 'prop-types'
import React from 'react'
import upperFirst from 'lodash/upperFirst'

const Css = PropTypes.objectOf(PropTypes.string)
const Field = PropTypes.shape({
  name: PropTypes.string,
  label: PropTypes.string,
  input: PropTypes.string,
  isKey: PropTypes.bool,
  isUnbroken: PropTypes.bool,
  examples: PropTypes.arrayOf(PropTypes.string),
})
const Description = PropTypes.shape({
  item: PropTypes.string,
  items: PropTypes.string,
  path: PropTypes.string,
  ids: PropTypes.arrayOf(PropTypes.string),
  shown: PropTypes.arrayOf(Field),
  added: PropTypes.arrayOf(Field),
  edited: PropTypes.arrayOf(Field),
})

const getCellClass = ({ input, isUnbroken }, css) => {
  if (input === 'number') return css.number
  return isUnbroken ? css.unbroken : undefined
}

function Value({ css, field: { input, examples }, row }) {
  const value = examples[row]
  if (input !== 'checkbox') return value
  return value === 'true' ? (
    <span className={css.yes}>Yes</span>
  ) : (
    <span className={css.no}>No</span>
  )
}

function Home({ css, title, text, pages }) {
  return (
    <main>
      <div className={css.hero}>
        <div className={css.heroBox}>
          <h1 className={css.heroTitle}>{title}</h1>
          {text && <p className={css.heroText}>{text}</p>}
        </div>
      </div>
      <div className={css.main}>
        <ul className={css.list}>
          {pages.map(({ item, items, path }) => (
            <li key={path} className={css.listItem}>
              <a className={css.listLink} href={path}>
                {upperFirst(items)}
              </a>
              <a className={css.plainButton} href={`${path}/add`}>
                Add {item}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}

function List({ css, title, page: { item, path, ids, shown } }) {
  return (
    <main className={css.main}>
      <div className={css.top}>
        <h1 className={css.title}>{title}</h1>
        <a className={css.button} href={`${path}/add`}>
          Add {item}
        </a>
      </div>
      <div className={css.tableBox}>
        <table className={css.table}>
          <thead>
            <tr>
              {shown.map(field => (
                <th
                  key={field.name}
                  scope='col'
                  className={field.input === 'number' ? css.number : undefined}
                >
                  {field.label}
                </th>
              ))}
              <th scope='col' aria-label='Actions' />
            </tr>
          </thead>
          <tbody>
            {ids.map((id, row) => (
              <tr key={id}>
                {shown.map(field => (
                  <td key={field.name} className={getCellClass(field, css)}>
                    {field.isKey ? (
                      <a className={css.idLink} href={`${path}/${id}`}>
                        {id}
                      </a>
                    ) : (
                      <Value css={css} field={field} row={row} />
                    )}
                  </td>
                ))}
                <td className={css.actions}>
                  <a className={css.action} href={`${path}/edit/${id}`}>
                    Edit
                  </a>
                  <button type='button' className={css.dangerAction}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  )
}

function Details({ css, title, page: { items, path, ids, shown } }) {
  return (
    <main className={css.main}>
      <a className={css.crumb} href={path}>
        {upperFirst(items)}
      </a>
      <div className={css.top}>
        <h1 className={css.title}>{title}</h1>
        <div className={css.buttons}>
          <a className={css.button} href={`${path}/edit/${ids[1]}`}>
            Edit
          </a>
          <button type='button' className={css.dangerButton}>
            Delete
          </button>
        </div>
      </div>
      <dl className={css.details}>
        {shown.map(field => (
          <div key={field.name} className={css.detail}>
            <dt className={css.label}>{field.label}</dt>
            <dd className={css.value}>
              <Value css={css} field={field} row={1} />
            </dd>
          </div>
        ))}
      </dl>
    </main>
  )
}

function Input({ css, field: { name, label, input, examples }, isEmpty }) {
  const value = isEmpty ? '' : examples[1]
  if (input === 'checkbox')
    return (
      <div className={css.check}>
        <input
          id={name}
          type='checkbox'
          className={css.checkbox}
          checked={value === 'true'}
          readOnly
        />
        <label className={css.checkLabel} htmlFor={name}>
          {label}
        </label>
      </div>
    )
  return (
    <div className={css.field}>
      <label className={css.fieldLabel} htmlFor={name}>
        {label}
      </label>
      <input
        id={name}
        type={input}
        className={css.input}
        value={input === 'datetime-local' ? value.replace(' ', 'T') : value}
        readOnly
      />
    </div>
  )
}

function Form({ css, title, page: { items, path, added, edited }, isNew }) {
  return (
    <main className={css.main}>
      <a className={css.crumb} href={path}>
        {upperFirst(items)}
      </a>
      <div className={css.top}>
        <h1 className={css.title}>{title}</h1>
      </div>
      <form className={css.form}>
        <div className={css.fields}>
          {(isNew ? added : edited).map(field => (
            <Input key={field.name} css={css} field={field} isEmpty={isNew} />
          ))}
        </div>
        <div className={css.submit}>
          <button type='button' className={css.button}>
            Save
          </button>
          <a className={css.plainButton} href={path}>
            Cancel
          </a>
        </div>
      </form>
    </main>
  )
}

const contents = { list: List, details: Details, add: Form, edit: Form }

// A page with the same markup as the templates of the API. `css` has the names
// of the classes, and `pages` a description of every entity in the menu.
export default function PagePreview({
  view,
  css,
  name,
  text,
  logo,
  page,
  pages,
}) {
  const Content = contents[view.key]
  return (
    <>
      <header className={css.header}>
        <nav className={css.nav} aria-label='Main'>
          <a className={css.brand} href='/'>
            {logo ? <img className={css.logo} src={logo} alt={name} /> : name}
          </a>
          <ul className={css.links}>
            {pages.map(({ items, path }) => (
              <li key={path} className={css.item}>
                <a
                  className={css.link}
                  href={path}
                  aria-current={
                    Content && path === page.path ? 'page' : undefined
                  }
                >
                  {upperFirst(items)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      {Content ? (
        <Content
          css={css}
          title={view.title}
          page={page}
          isNew={view.key === 'add'}
        />
      ) : (
        <Home css={css} title={name} text={text} pages={pages} />
      )}
    </>
  )
}

Value.propTypes = {
  css: Css.isRequired,
  field: Field.isRequired,
  row: PropTypes.number.isRequired,
}

Home.propTypes = {
  css: Css.isRequired,
  title: PropTypes.string.isRequired,
  text: PropTypes.string.isRequired,
  pages: PropTypes.arrayOf(Description).isRequired,
}

List.propTypes = {
  css: Css.isRequired,
  title: PropTypes.string.isRequired,
  page: Description.isRequired,
}

Details.propTypes = List.propTypes

Input.propTypes = {
  css: Css.isRequired,
  field: Field.isRequired,
  isEmpty: PropTypes.bool.isRequired,
}

Form.propTypes = { ...List.propTypes, isNew: PropTypes.bool.isRequired }

PagePreview.defaultProps = { text: '', logo: '' }

PagePreview.propTypes = {
  view: PropTypes.shape({
    key: PropTypes.string,
    title: PropTypes.string,
  }).isRequired,
  css: Css.isRequired,
  name: PropTypes.string.isRequired,
  text: PropTypes.string,
  logo: PropTypes.string,
  page: Description.isRequired,
  pages: PropTypes.arrayOf(Description).isRequired,
}
