import PropTypes from 'prop-types'
import React from 'react'

import BoxOptions from '../form/BoxOptions'
import MarkedCode from '../layout/MarkedCode'
import kinds, { hasArrow } from '../UmlGraph/kinds'
import { toLinkCode, toNames } from './example'

// Half a link, up to the crease. As in the builder, arrows point at the "many".
export function UmlLine({ side, count, other, shown }) {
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
export function UmlPanel({
  name,
  fields,
  lean,
  open,
  before,
  after,
  goesOn,
  code,
}) {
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
              {fields.map(field => (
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

export default function Uml({
  names,
  relation,
  onRelation,
  third,
  onThird,
  rest,
  isMongo,
}) {
  const [from, to, label] = kinds[relation]
  const [book, publisher] = [toNames('Book'), toNames('Publisher')]
  const [firstCode, bookCode] = toLinkCode(names, relation, book, rest, isMongo)
  const [thirdCode, publisherCode] = toLinkCode(
    book,
    'MANY_TO_ONE',
    publisher,
    rest,
    isMongo
  )

  return (
    <section className='home-uml'>
      <div className='home-uml-text'>
        <h2>Links that are right the first time</h2>
        <p>
          {isMongo ? 'References between documents' : 'JPA mappings'} are easy
          to get wrong. Draw yours in UML and both ends are correct: the owner,
          the {isMongo ? 'lookup' : 'foreign key'}, and no endless loops in your
          JSON.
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
          fields={['id: Long', 'name: String', 'email: String']}
          after={
            <UmlLine key={relation} side='after' count={from} other={to} />
          }
          goesOn
          code={firstCode}
        />
        <UmlPanel
          lean='up'
          name='Book'
          fields={['id: Long', 'title: String']}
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
          fields={['id: Long', 'city: String']}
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
  isMongo: PropTypes.bool.isRequired,
}
