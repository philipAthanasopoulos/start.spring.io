import PropTypes from 'prop-types'
import React, { useContext, useState } from 'react'
import { toast } from 'react-toastify'

import ConfirmDialog from './ConfirmDialog'
import parseSchema, { readText } from '../../utils/SqlSchema'
import Upload from '../form/Upload'
import { InitializrContext } from '../../reducer/Initializr'
import { count, listNames } from './controllers'

const megabyte = 1024 * 1024
const maxSize = 50 * megabyte

// A schema can have hundreds of them.
const listSome = names =>
  listNames(
    names.length > 4
      ? [...names.slice(0, 3), `${names.length - 3} more`]
      : names
  )

// What did not come along as it was
const describe = ({ leftOut, leftOutTables, newKeys, plainLinks, isByName }) =>
  [
    isByName &&
      'The file has no foreign keys, so the relationships come from names like customer_id.',
    newKeys.length > 0 &&
      `${listSome(newKeys)} ${
        newKeys.length > 1 ? 'get' : 'gets'
      } an id, because every entity needs a key of its own.`,
    plainLinks.length > 0 &&
      `${listSome(plainLinks)} ${
        plainLinks.length > 1 ? 'stay plain fields' : 'stays a plain field'
      }, because a relationship would use a name twice.`,
    leftOut.length > 0 &&
      `Left out, because no entity can have ${
        leftOut.length > 1 ? 'such types' : 'such a type'
      }: ${listSome(leftOut)}.`,
    leftOutTables.length > 0 &&
      `Left out, because ${
        leftOutTables.length > 1 ? 'they are' : 'it is'
      } not for your app: ${listSome(leftOutTables)}.`,
    'Your app makes new tables, without rules like NOT NULL. The database behind the file stays as it is.',
  ].filter(Boolean)

// Turns a file with the tables of a database into entities and relationships.
// It is read here and does not leave the browser.
export default function SqlImport({ id, children, onImport }) {
  const { values, dispatch } = useContext(InitializrContext)
  const [isReading, setReading] = useState(false)
  const [found, setFound] = useState(null)
  const entities = (values.domainClassDescriptions || []).filter(
    ({ className, fields }) => className || fields.length > 1
  )

  const read = async file => {
    if (file.size > maxSize) {
      toast.error(
        `${file.name} is larger than ${
          maxSize / megabyte
        } MB. Export the tables without their data.`
      )
      return
    }
    setReading(true)
    try {
      const schema = parseSchema(readText(await file.arrayBuffer()))
      if (schema.domainClassDescriptions.length > 0) {
        setFound({ ...schema, name: file.name })
      } else {
        toast.error(`${file.name} has no CREATE TABLE to read.`)
      }
    } catch (error) {
      toast.error(`${file.name} could not be read.`)
    }
    setReading(false)
  }

  return (
    <>
      <Upload
        id={id}
        label='SQL file'
        accept='.sql,.ddl,.txt,application/sql,text/plain'
        title='Turn the tables of a database into entities'
        disabled={isReading}
        onFile={read}
      >
        {isReading ? 'Reading…' : children}
      </Upload>
      {found && (
        <ConfirmDialog
          title={`Import ${count(
            found.domainClassDescriptions.length,
            'entity',
            'entities'
          )}?`}
          text={`From ${found.name}, with ${count(
            found.associationDescriptions.length,
            'relationship'
          )}.${
            entities.length > 0
              ? ` This replaces the ${count(
                  entities.length,
                  'entity',
                  'entities'
                )} you have now.`
              : ''
          }`}
          action={entities.length > 0 ? 'Replace' : 'Import'}
          cancel='Cancel'
          isDanger={entities.length > 0}
          onConfirm={() => {
            dispatch({ type: 'IMPORT_ENTITIES', payload: found })
            onImport()
          }}
          onClose={() => setFound(null)}
        >
          <ul>
            {describe(found).map(note => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </ConfirmDialog>
      )}
    </>
  )
}

SqlImport.defaultProps = {
  onImport: () => {},
}

SqlImport.propTypes = {
  id: PropTypes.string.isRequired,
  children: PropTypes.string.isRequired,
  onImport: PropTypes.func,
}
