// The way back from plural.js, for the names of tables. Names like orderItems
// keep their capitals.
const exceptions = [
  [/(men|sk)us$/i, '$1u'],
  [/(ap|kp|tax)is$/i, '$1i'],
  [/(^|wo)(m)en$/i, '$1$2an'],
]

// These are no plurals, and short words like sms are not either.
const same =
  /(ss|us|is|alias|atlas|canvas|kubernetes|lens|news|series|species)$/i
const short = /(^[a-z]|[A-Z])[a-z\d]{0,2}$/

const rules = [
  [/(child)ren$/i, '$1'],
  [/(p)eople$/i, '$1erson'],
  [/([lm])ice$/i, '$1ouse'],
  [/(quiz)zes$/i, '$1'],
  [/(analy|cri|diagno)ses$/i, '$1sis'],
  [/(alias|atlas|canvas|lens)es$/i, '$1'],
  [/(shel|hal)ves$/i, '$1f'],
  [/(calor|cook|hood|mov|self|zomb)ies$/i, '$1ie'],
  [/ies$/i, 'y'],
  [/([ao]use|cache|shoe)s$/i, '$1'],
  [/(ss|us|x|zz|[cs]h|o)es$/i, '$1'],
  [/s$/i, ''],
]

export default function singular(word) {
  const rule =
    exceptions.find(([ending]) => ending.test(word)) ||
    (!same.test(word) &&
      !short.test(word) &&
      rules.find(([ending]) => ending.test(word)))
  return rule ? word.replace(...rule) : word
}
