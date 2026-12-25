// The same rules as InitializrConfiguration.java in the API, so the preview
// shows the names that end up in the project.

const isIdentifier = text =>
  /^[\p{L}\p{Nl}\p{Sc}\p{Pc}][\p{L}\p{Nl}\p{Sc}\p{Pc}\p{Nd}\p{Mn}\p{Mc}]*$/u.test(
    text
  )

export const removeAccents = text =>
  text.normalize('NFD').replace(/\p{M}/gu, '')

const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1)

const keywords =
  'abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null _'.split(
    ' '
  )

// 'my-shop' becomes 'MyShopApplication'.
export const getApplicationName = name => {
  const words = removeAccents(name)
    .trim()
    .replace(/([^A-Z])(?=[A-Z])/g, '$1\n')
    .replace(/([A-Z])(?=[A-Z][a-z])/g, '$1\n')
    .split('\n')
    .map(word => capitalize(word.toLowerCase()))
    .join('')
    .split(/[_\- :]+/)
    .map(capitalize)
    .join('')
  const result = words.endsWith('Application') ? words : `${words}Application`
  return isIdentifier(result) &&
    result !== 'SpringApplication' &&
    result !== 'SpringBootApplication'
    ? result
    : 'Application'
}

// 'org.acme.my-shop' becomes 'org.acme.my_shop'.
export const getPackageName = (name, fallback) => {
  const result = removeAccents(name)
    .trim()
    .replace(/-/g, '_')
    .split(/\W+/)
    .filter(Boolean)
    .map(part => part.replace(/^[0-9]+(?!$)/, '_'))
    .reduce(
      (path, part) => path + (path && !/^[0-9]+$/.test(part) ? '.' : '') + part,
      ''
    )
  return result === '' ||
    /^[0-9]/.test(result) ||
    result === 'org.springframework' ||
    result.split('.').some(part => keywords.includes(part))
    ? fallback
    : result
}
