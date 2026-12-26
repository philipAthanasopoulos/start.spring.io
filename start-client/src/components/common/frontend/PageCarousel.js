import PropTypes from 'prop-types'
import React, { useEffect, useRef, useState } from 'react'
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu'

import { isStill } from '../../utils/Rows'

// The pages are drawn as large as a screen and then made smaller. In a narrow
// card that would leave nothing to read, so there they look as on a phone.
const getSize = cardWidth =>
  cardWidth < 560
    ? { width: Math.max(390, cardWidth), height: 620 }
    : { width: 1200, height: 780 }

const getStep = ({ children: [first, second] }) =>
  second.offsetLeft - first.offsetLeft

// A card for each view, with its page in it
export default function PageCarousel({ views, renderPage, children }) {
  const track = useRef(null)
  const settled = useRef(0)
  const [current, setCurrent] = useState(0)
  const [cardWidth, setCardWidth] = useState(0)

  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) =>
      setCardWidth(contentRect.width)
    )
    observer.observe(track.current.firstElementChild)
    return () => {
      observer.disconnect()
      clearTimeout(settled.current)
    }
  }, [])

  const show = index => {
    setCurrent(index)
    track.current.scrollTo({
      left: index * getStep(track.current),
      behavior: isStill() ? 'auto' : 'smooth',
    })
  }

  const { width, height } = getSize(cardWidth)
  return (
    <section className='carousel' aria-label='Preview of the pages'>
      <div className='carousel-bar'>
        {children}
        <div className='carousel-views'>
          {views.map(({ key, text }, index) => (
            <button
              key={key}
              type='button'
              aria-current={index === current}
              onClick={() => show(index)}
            >
              {text}
            </button>
          ))}
        </div>
        <div className='carousel-arrows'>
          <button
            type='button'
            className='icon-button'
            aria-label='Previous page'
            disabled={current === 0}
            onClick={() => show(current - 1)}
          >
            <LuChevronLeft />
          </button>
          <button
            type='button'
            className='icon-button'
            aria-label='Next page'
            disabled={current === views.length - 1}
            onClick={() => show(current + 1)}
          >
            <LuChevronRight />
          </button>
        </div>
      </div>
      <ul
        ref={track}
        className='carousel-track'
        style={{
          '--width': `${width}px`,
          '--height': `${height}px`,
          '--scale': cardWidth / width,
        }}
        onScroll={({ currentTarget: { scrollLeft } }) => {
          clearTimeout(settled.current)
          settled.current = setTimeout(
            () => setCurrent(Math.round(scrollLeft / getStep(track.current))),
            100
          )
        }}
      >
        {views.map(view => (
          <li key={view.key} className='page-card'>
            <p>
              localhost:8000<b>{view.path}</b>
            </p>
            {/* Only to look at. React 18 doesn't know this attribute yet. */}
            <div inert='' className='page-card-frame'>
              {renderPage(view)}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

PageCarousel.defaultProps = { children: null }

PageCarousel.propTypes = {
  views: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string,
      text: PropTypes.string,
      path: PropTypes.string,
    })
  ).isRequired,
  renderPage: PropTypes.func.isRequired,
  children: PropTypes.node,
}
