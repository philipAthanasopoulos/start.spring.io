// The measures of the boxes in both types of diagram. Whatever draws them, on
// the page or in a file, uses the same ones.
export const classBox = {
  minWidth: 150,
  header: 52,
  row: 28,
  padding: 12,
  side: 16,
}
export const tableBox = {
  minWidth: 190,
  header: 48,
  row: 32,
  key: 46,
  side: 14,
  gap: 28,
}

// How a field is written, in its two parts: the name and the type.
export const fieldParts = ([name, type]) => [
  `- ${name}`,
  type ? `: ${type}` : '',
]

const widest = widths => Math.ceil(Math.max(...widths))

// `measure` gives the width of a text; true for the bold ones in the header.
export const sizeOfClass = ({ name, fields }, measure) => ({
  width: widest([
    classBox.minWidth,
    measure(name, true) + 2 * classBox.side,
    ...fields.map(
      field => measure(fieldParts(field).join(''), false) + 2 * classBox.side
    ),
  ]),
  height:
    classBox.header +
    2 * classBox.padding +
    Math.max(fields.length, 0.2) * classBox.row,
})

export const sizeOfTable = ({ name, columns }, measure) => ({
  width: widest([
    tableBox.minWidth,
    measure(name, true) + 2 * tableBox.side,
    ...columns.map(
      column =>
        tableBox.key +
        tableBox.side +
        measure(column.name, false) +
        tableBox.gap +
        measure(column.type, false) +
        tableBox.side
    ),
  ]),
  height: tableBox.header + Math.max(columns.length, 0.5) * tableBox.row,
})
