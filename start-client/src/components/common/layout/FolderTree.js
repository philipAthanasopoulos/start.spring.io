import PropTypes from 'prop-types'
import React from 'react'
import { LuFile, LuFolder, LuFolderOpen } from 'react-icons/lu'

import { Marked } from './MarkedCode'

const getIcon = item => {
  if (typeof item === 'string') return item.startsWith('...') ? null : LuFile
  return item.items ? LuFolderOpen : LuFolder
}

// Folders, which are open if they have `items`, and files, which are only a name
export default function FolderTree({ items }) {
  return (
    <ul className='folder-tree'>
      {items.map(item => {
        const Icon = getIcon(item)
        const name = item.name || item
        return (
          <li key={name}>
            <span className='folder-row'>
              {Icon && (
                <Icon className={Icon === LuFile ? '' : 'folder-icon'} />
              )}
              <span>
                <Marked>{name}</Marked>
              </span>
            </span>
            {item.items && <FolderTree items={item.items} />}
          </li>
        )
      })}
    </ul>
  )
}

FolderTree.propTypes = {
  items: PropTypes.arrayOf(
    PropTypes.oneOfType([
      PropTypes.string,
      PropTypes.shape({ name: PropTypes.string }),
    ])
  ).isRequired,
}
