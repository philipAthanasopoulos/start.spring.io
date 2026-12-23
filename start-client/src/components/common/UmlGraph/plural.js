// The API names tables with the plurals of evo-inflector. These are its rules
// for the words that entities are usually named after.
const same =
  /(fish|sheep|deer|chassis|corps|headquarters|homework|news|series|species)$/

const rules = [
  [/^child$/, 'children'],
  [/^quiz$/, 'quizzes'],
  [/([lm])ouse$/, '$1ice'],
  [/tooth$/, 'teeth'],
  [/goose$/, 'geese'],
  [/foot$/, 'feet'],
  [/^human$/, 'humans'],
  [/man$/, 'men'],
  [/([csx])is$/, '$1es'],
  [/^codex$/, 'codices'],
  [/^(phenomen|criteri)on$/, '$1a'],
  [/^(dat|curricul)um$/, '$1a'],
  [/([aeo]l|[^d]ea|ar)f$/, '$1ves'],
  [/([nlw]i)fe$/, '$1ves'],
  [/([aeiou])y$/, '$1ys'],
  [/y$/, 'ies'],
  [/(s|x|zz|[cs]h)$/, '$1es'],
  [
    /([aeiou]o|alto|auto|casino|dynamo|ghetto|photo|piano|solo|virtuoso)$/,
    '$1s',
  ],
  [/o$/, 'oes'],
  [/$/, 's'],
]

export default function plural(word) {
  if (same.test(word)) return word
  const [ending, replacement] = rules.find(([rule]) => rule.test(word))
  return word.replace(ending, replacement)
}
