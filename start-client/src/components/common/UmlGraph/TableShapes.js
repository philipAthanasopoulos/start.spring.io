import PropTypes from 'prop-types'
import React from 'react'

import colors from './colors'
import drawSign, { circle } from './signs'
import { tableBox } from './shapes'

export function TableBox({ node: { name, columns }, width, height }) {
  const { header, row: rowHeight, key: keyWidth, side } = tableBox
  return (
    <>
      <rect width={width} height={height} fill={colors.paper} />
      <rect
        y={header}
        width={keyWidth}
        height={height - header}
        fill={colors.shade}
      />
      <rect width={width} height={header} fill={colors.green} />
      <path
        d={`M 0 ${header} H ${width} M ${keyWidth} ${header} V ${height}`}
        stroke={colors.ink}
      />
      <rect
        width={width}
        height={height}
        fill='none'
        stroke={colors.ink}
        strokeWidth='2'
      />
      <text x={side} y={header / 2 + 6} fontSize='17' fontWeight='600'>
        {name}
      </text>
      {columns.map((column, row) => {
        const y = header + row * rowHeight + rowHeight / 2 + 5
        return (
          // eslint-disable-next-line react/no-array-index-key
          <React.Fragment key={row}>
            <text
              x={keyWidth / 2}
              y={y}
              textAnchor='middle'
              fontSize='13'
              fontWeight='600'
            >
              {column.key}
            </text>
            <text x={keyWidth + side} y={y} fontSize='15'>
              {column.name}
            </text>
            <text
              x={width - side}
              y={y}
              textAnchor='end'
              fontSize='15'
              fillOpacity='0.72'
            >
              {column.type}
            </text>
          </React.Fragment>
        )
      })}
    </>
  )
}

TableBox.propTypes = {
  node: PropTypes.shape({
    name: PropTypes.string,
    columns: PropTypes.arrayOf(
      PropTypes.shape({
        name: PropTypes.string,
        type: PropTypes.string,
        key: PropTypes.string,
      })
    ),
  }).isRequired,
  width: PropTypes.number.isRequired,
  height: PropTypes.number.isRequired,
}

export function TableEnd({ link: { ends }, end, place, color, background }) {
  const { path, middle } = drawSign(place, ends[end])
  return (
    <g fill='none' stroke={color} strokeWidth='2'>
      <path d={path} />
      {middle && (
        <circle
          cx={middle.x}
          cy={middle.y}
          r={circle.radius}
          fill={background}
        />
      )}
    </g>
  )
}

TableEnd.propTypes = {
  link: PropTypes.shape({ ends: PropTypes.arrayOf(PropTypes.string) })
    .isRequired,
  end: PropTypes.number.isRequired,
  place: PropTypes.shape({ point: PropTypes.shape({ x: PropTypes.number }) })
    .isRequired,
  color: PropTypes.string.isRequired,
  background: PropTypes.string.isRequired,
}
