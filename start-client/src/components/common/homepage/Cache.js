import PropTypes from 'prop-types'
import React from 'react'

import MarkedCode from '../layout/MarkedCode'
import { Radio } from '../form'
import { caches } from '../builder/databases'

const options = [{ key: '', text: 'None' }, ...caches]

// In short lines, so they do not break halfway a word.
const settings = {
  'cache-redis': '.url=${REDIS_URL:…}', // eslint-disable-line no-template-curly-in-string
  'cache-caffeine': '.size=10000',
}

const reads = Array.from({ length: 100 }, (_, i) => i)

// How many of 100 reads get to the database. Counted in generated projects: the
// REST API, the web page and GraphQL, one record and the whole list.
export default function Cache({ cls, cache, onCache }) {
  const chosen = caches.find(({ key }) => key === cache)
  const queries = chosen ? 1 : reads.length
  const queryText = `${queries} ${queries === 1 ? 'query' : 'queries'}`

  return (
    <section className='home-uml home-cache'>
      <div className='home-uml-text'>
        <h2>
          {reads.length} reads,
          <br />
          {queryText}
        </h2>
        <p>
          Your database can take a break. One click and every API and page reads
          from the cache, in Redis or Caffeine. Changes still show up right
          away.
        </p>
        <h3 id='home-cache'>Caching</h3>
        <Radio
          labelledBy='home-cache'
          options={options}
          selected={cache}
          onChange={onCache}
        />
      </div>
      <div className='home-cache-show'>
        <div>
          <div className='home-reads' aria-hidden='true'>
            {reads.map(i => (
              <span
                key={i}
                className={i < queries ? 'is-query' : ''}
                style={{ '--i': i }}
              />
            ))}
          </div>
          <p className='home-reads-key' aria-live='polite'>
            <span className='is-query'>{queryText} to your database</span>
            {chosen && (
              <span>
                {reads.length - queries} answered by {chosen.text}
              </span>
            )}
          </p>
        </div>
        <div className='home-cache-code'>
          <h3>{chosen ? `${chosen.text}, set up for you` : 'No cache'}</h3>
          <MarkedCode key={cache}>
            {chosen
              ? `@Entity
«@Cacheable»
public class «${cls}» {

# application.properties
spring.jpa.properties
    .cache.ttl=«10m»
spring.jpa.properties
    .cache${settings[cache]}`
              : '// no extra code'}
          </MarkedCode>
        </div>
      </div>
    </section>
  )
}

Cache.propTypes = {
  cls: PropTypes.string.isRequired,
  cache: PropTypes.string.isRequired,
  onCache: PropTypes.func.isRequired,
}
