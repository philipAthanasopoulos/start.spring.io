// The API names tables with the plurals of evo-inflector. These are its rules
// for the words that entities are usually named after. Names like OrderItem keep
// their capitals.
const same =
  /(fish|sheep|deer|chassis|corps|headquarters|homework|news|series|species)$/i

const rules = [
  [/child$/i, '$&ren'],
  [/quiz$/i, '$&zes'],
  [/([lm])ouse$/i, '$1ice'],
  [/tooth$/i, 'teeth'],
  [/goose$/i, 'geese'],
  [/foot$/i, 'feet'],
  [/human$/i, '$&s'],
  [/man$/i, 'men'],
  [/([csx])is$/i, '$1es'],
  [/codex$/i, 'codices'],
  [/(phenomen|criteri)on$/i, '$1a'],
  [/(dat|curricul)um$/i, '$1a'],
  [/([aeo]l|[^d]ea|ar)f$/i, '$1ves'],
  [/([nlw]i)fe$/i, '$1ves'],
  [/([aeiou])y$/i, '$1ys'],
  [/y$/i, 'ies'],
  [/(s|x|zz|[cs]h)$/i, '$1es'],
  [
    /([aeiou]o|alto|auto|casino|dynamo|ghetto|photo|piano|solo|virtuoso)$/i,
    '$1s',
  ],
  [/o$/i, '$&es'],
  [/$/, 's'],
]

export default function plural(word) {
  if (same.test(word)) return word
  const [ending, replacement] = rules.find(([rule]) => rule.test(word))
  return word.replace(ending, replacement)
}
