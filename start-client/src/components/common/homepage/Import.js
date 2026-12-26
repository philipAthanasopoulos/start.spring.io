import PropTypes from 'prop-types'
import React, { useState } from 'react'
import { Link } from 'react-router'

import BoxOptions from '../form/BoxOptions'
import MarkedCode from '../layout/MarkedCode'
import databases from '../builder/databases'
import kinds from '../UmlGraph/kinds'
import parseSchema from '../../utils/SqlSchema'
import { UmlLine, UmlPanel } from './Uml'
import { toLinkCode, toNames } from './example'

// The same two tables, as people write them for each database
export const schemas = {
  postgresql: `create table «customers» (
  id bigserial primary key,
  full_name text not null,
  since date
);
create table «orders» (
  id bigserial primary key,
  total numeric(10, 2),
  «customer_id» bigint
    references «customers»
);`,
  mysql: `CREATE TABLE \`«customers»\` (
  \`id\` bigint AUTO_INCREMENT,
  \`full_name\` varchar(80),
  \`since\` date,
  PRIMARY KEY (\`id\`)
);
CREATE TABLE \`«orders»\` (
  \`id\` bigint AUTO_INCREMENT,
  \`total\` decimal(10,2),
  \`«customer_id»\` bigint,
  PRIMARY KEY (\`id\`),
  FOREIGN KEY (\`«customer_id»\`)
  REFERENCES \`«customers»\` (\`id\`)
);`,
  sqlserver: `CREATE TABLE [dbo].[«Customers»] (
  [Id] bigint IDENTITY PRIMARY KEY,
  [FullName] nvarchar(80),
  [Since] date
);
CREATE TABLE [dbo].[«Orders»] (
  [Id] bigint IDENTITY PRIMARY KEY,
  [Total] money,
  [«CustomerId»] bigint
    REFERENCES [dbo].[«Customers»]
);`,
  oracle: `CREATE TABLE «CUSTOMERS» (
  ID NUMBER(19) PRIMARY KEY,
  FULL_NAME VARCHAR2(80),
  SINCE DATE
);
CREATE TABLE «ORDERS» (
  ID NUMBER(19) PRIMARY KEY,
  TOTAL NUMBER(10,2),
  «CUSTOMER_ID» NUMBER(19)
    REFERENCES «CUSTOMERS»
);`,
}

export const readExample = database =>
  parseSchema(schemas[database].replace(/[«»]/g, ''))

const list = ({ fields }) =>
  fields.map(
    ({ fieldName, classType }) => `${fieldName}: ${classType.split('.').pop()}`
  )

// Tables that become classes, read as the builder does it
export default function Import({ rest, isMongo, onUpload }) {
  const [database, setDatabase] = useState('postgresql')
  const {
    domainClassDescriptions: [one, many],
    associationDescriptions: [{ assotiationType }],
  } = readExample(database)
  const [from, to, label] = kinds[assotiationType]
  const [oneCode, manyCode] = toLinkCode(
    toNames(one.className),
    assotiationType,
    toNames(many.className),
    rest,
    isMongo
  )

  return (
    <section className='home-uml home-import'>
      <div className='home-uml-text'>
        <h2>Start with the database you have</h2>
        <p>
          Upload its SQL schema and the classes draw themselves: keys, types,
          links and all. The file never leaves your browser.
        </p>
        <h3 id='home-schema'>Your database</h3>
        <BoxOptions
          labelledBy='home-schema'
          options={databases.filter(({ key }) => schemas[key])}
          selected={database}
          onChange={setDatabase}
        />
        <Link className='home-link' to='/app' onClick={onUpload}>
          Upload your schema
        </Link>
      </div>
      <div
        className='home-uml-sheet'
        role='group'
        aria-label={`UML class diagram. ${one.className} to ${
          many.className
        }: ${label.toLowerCase()}.`}
      >
        <div className='fold fold-down'>
          <div className='fold-face'>
            <div className='uml-code'>
              <MarkedCode key={database}>{schemas[database]}</MarkedCode>
            </div>
          </div>
        </div>
        <UmlPanel
          lean='up'
          name={one.className}
          fields={list(one)}
          after={<UmlLine side='after' count={from} other={to} />}
          goesOn
          code={oneCode}
        />
        <UmlPanel
          lean='down'
          name={many.className}
          fields={list(many)}
          before={<UmlLine side='before' count={to} other={from} />}
          code={manyCode}
        />
      </div>
    </section>
  )
}

Import.propTypes = {
  rest: PropTypes.bool.isRequired,
  isMongo: PropTypes.bool.isRequired,
  onUpload: PropTypes.func.isRequired,
}
