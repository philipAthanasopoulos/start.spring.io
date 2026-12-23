import PropTypes from 'prop-types'
import React from 'react'

import { classBox, fieldParts } from './shapes'
import colors from './colors'
import { hasArrow } from './kinds'

export function ClassBox({ node: { name, fields }, width, height }) {
  return (
    <>
      <rect
        width={width}
        height={height}
        fill={colors.green}
        stroke={colors.ink}
        strokeWidth='2'
      />
      <rect
        width={width}
        height={classBox.header}
        fill={colors.paper}
        stroke={colors.ink}
        strokeWidth='2'
      />
      <text
        x={width / 2}
        y={classBox.header / 2 + 6}
        textAnchor='middle'
        fontSize='17'
        fontWeight='600'
      >
        {name}
      </text>
      {fields.map(fieldParts).map(([field, type], row) => (
        <text
          // eslint-disable-next-line react/no-array-index-key
          key={row}
          x={classBox.side}
          y={classBox.header + classBox.padding + row * classBox.row + 19}
          fontSize='15'
        >
          {field}
          <tspan fillOpacity='0.72'>{type}</tspan>
        </text>
      ))}
    </>
  )
}

ClassBox.propTypes = {
  node: PropTypes.shape({
    name: PropTypes.string,
    fields: PropTypes.arrayOf(PropTypes.arrayOf(PropTypes.string)),
  }).isRequired,
  width: PropTypes.number.isRequired,
  height: PropTypes.number.isRequired,
}

export function ClassEnd({ link: { kind }, end, place: { count, arrow } }) {
  const isMany = kind[end] === '*'
  return (
    <>
      <text
        x={count.x}
        // The star of this font is small and sits high.
        y={count.y + (isMany ? 9 : 0)}
        textAnchor={count.textAnchor}
        fontSize={isMany ? 28 : 17}
        fontWeight='600'
      >
        {kind[end]}
      </text>
      {hasArrow(kind, end) && <polygon points={arrow} />}
    </>
  )
}

ClassEnd.propTypes = {
  link: PropTypes.shape({ kind: PropTypes.arrayOf(PropTypes.string) })
    .isRequired,
  end: PropTypes.number.isRequired,
  place: PropTypes.shape({
    count: PropTypes.shape({
      x: PropTypes.number,
      y: PropTypes.number,
      textAnchor: PropTypes.string,
    }),
    arrow: PropTypes.string,
  }).isRequired,
}
