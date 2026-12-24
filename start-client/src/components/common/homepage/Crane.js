import PropTypes from 'prop-types'
import React, { memo, useEffect, useRef, useState } from 'react'

import { drawCrane, ease } from './origami'
import { isStill } from '../../utils/Rows'

const facets = drawCrane(1).map((_, i) => i)
const mix = (a, b, t) => a + (b - a) * t
const clamp = t => Math.min(1, Math.max(0, t))
const middle = ({ left, width }) => left + width / 2

const shadowOf = (faces, place) =>
  faces.map(({ shadow }) => `M${shadow.map(place).join('L')}Z`).join('')

// One step of the folding, as a drawing. Once in view, it folds from a flat
// sheet up to that step. All go at the same pace, so they part one by one.
export const CraneFigure = memo(({ open }) => {
  const [now, setNow] = useState(isStill() ? open : 1)
  const svg = useRef(null)

  useEffect(() => {
    if (isStill()) return undefined
    let frame = 0
    const observer = new IntersectionObserver(
      ([{ isIntersecting }]) => {
        if (!isIntersecting) return
        observer.disconnect()
        const begin = performance.now() + 300
        const fold = time => {
          const next = Math.max(open, 1 - ease((time - begin) / 2000))
          setNow(next)
          if (next > open) frame = requestAnimationFrame(fold)
        }
        frame = requestAnimationFrame(fold)
      },
      { threshold: 0.7 }
    )
    observer.observe(svg.current)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [open])

  const faces = drawCrane(now)
  const place = ([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`
  return (
    <svg
      ref={svg}
      className='crane-figure'
      viewBox='-1.55 -1.45 3.1 2.8'
      aria-hidden='true'
      focusable='false'
    >
      <path d={shadowOf(faces, place)} />
      {facets.map(i => (
        <polygon
          key={i}
          points={faces[i].points.map(place).join(' ')}
          fill={faces[i].fill}
          stroke={faces[i].fill}
        />
      ))}
    </svg>
  )
})

CraneFigure.displayName = 'CraneFigure'
CraneFigure.propTypes = { open: PropTypes.number.isRequired }

// Where the sheet lies once its panels are flat. Offsets leave out their lean.
const measureSheet = sheet => {
  const { left, top } = sheet.getBoundingClientRect()
  const panels = [...sheet.children]
  const [first] = panels
  const right = Math.max(
    ...panels
      .filter(panel => panel.offsetTop === first.offsetTop)
      .map(panel => panel.offsetLeft + panel.offsetWidth)
  )
  return {
    left: left + first.offsetLeft,
    top: top + first.offsetTop,
    width: right - first.offsetLeft,
    height: first.offsetHeight,
  }
}

/**
 * The crane in the hero. It folds itself once, then scrolling unfolds it on its
 * way to the sheet. There `onLand(true)` lets the real sheet take over.
 */
export default function Crane({ slot, sheet, onLand }) {
  const svg = useRef(null)

  useEffect(() => {
    const canvas = svg.current
    const [shadow, ...polygons] = canvas.children
    const begin = performance.now()
    const aim = { turn: 0, tilt: 0 }
    const now = { open: null, turn: 0, tilt: 0 }
    let landed = false
    let last = begin
    let frame = 0

    const land = value => {
      landed = value
      canvas.style.visibility = value ? 'hidden' : 'visible'
      onLand(value)
    }

    const draw = time => {
      frame = 0
      // The page can go away just before the last frame.
      if (!slot.current || !sheet.current) return
      const from = slot.current.getBoundingClientRect()
      const to = measureSheet(sheet.current)
      const { scrollY, innerHeight } = window
      const end = Math.max(1, to.top + scrollY - innerHeight * 0.28)
      const scrolled = clamp(scrollY / end)

      // Some slack, so small moves near the end do not fold the sheet again.
      if (landed && scrolled > 0.88) return
      if (landed) land(false)

      const follow = 1 - Math.exp(-Math.min(50, time - last) / 90)
      last = time
      if (now.open === null) now.open = scrolled
      now.open += (scrolled - now.open) * follow
      now.turn += (aim.turn - now.turn) * follow * 0.6
      now.tilt += (aim.tilt - now.tilt) * follow * 0.6
      const folding = 1 - ease((time - begin - 250) / 1500)

      if (scrolled === 1 && now.open > 0.995) {
        now.open = 1
        land(true)
        return
      }

      const size = Math.min(from.width / 2.7, from.height / 1.6)
      const grown = ease(now.open)
      // A square first, which then stretches to the shape of the sheet.
      const square = mix(size, Math.min(to.width, to.height) / 2, grown)
      const stretch = ease((now.open - 0.4) / 0.55)
      const wide = mix(square, to.width / 2, stretch)
      const tall = mix(square, to.height / 2, stretch)
      const x = mix(middle(from), middle(to), scrolled)
      const y = mix(
        from.top + from.height / 2 + size * 0.3 * (1 - ease(folding)),
        to.top + to.height / 2,
        scrolled
      )
      const place = ([px, py]) =>
        `${(x + px * wide).toFixed(1)},${(y + py * tall).toFixed(1)}`

      const faces = drawCrane(
        Math.max(folding, clamp((now.open - 0.04) / 0.86)),
        now.turn,
        now.tilt
      )
      shadow.setAttribute('d', shadowOf(faces, place))
      faces.forEach(({ points, fill }, i) => {
        polygons[i].setAttribute('points', points.map(place).join(' '))
        polygons[i].setAttribute('fill', fill)
        polygons[i].setAttribute('stroke', fill)
      })

      const isMoving =
        folding > 0 ||
        Math.abs(scrolled - now.open) > 0.0005 ||
        Math.abs(aim.turn - now.turn) + Math.abs(aim.tilt - now.tilt) > 0.001
      // eslint-disable-next-line no-use-before-define
      if (isMoving) wake()
    }

    const wake = () => {
      if (!frame) frame = requestAnimationFrame(draw)
    }

    const look = ({ pointerType, clientX, clientY }) => {
      if (pointerType !== 'mouse') return
      aim.turn = (clientX / window.innerWidth - 0.5) * 0.7
      aim.tilt = (clientY / window.innerHeight - 0.5) * 0.3
      wake()
    }

    const resized = new ResizeObserver(wake)
    resized.observe(slot.current)
    resized.observe(sheet.current)
    window.addEventListener('scroll', wake, { passive: true })
    window.addEventListener('resize', wake)
    window.addEventListener('pointermove', look)
    return () => {
      cancelAnimationFrame(frame)
      resized.disconnect()
      window.removeEventListener('scroll', wake)
      window.removeEventListener('resize', wake)
      window.removeEventListener('pointermove', look)
    }
  }, [slot, sheet, onLand])

  return (
    <svg
      ref={svg}
      className='home-crane-art'
      aria-hidden='true'
      focusable='false'
    >
      <path />
      {facets.map(i => (
        <polygon key={i} />
      ))}
    </svg>
  )
}

const element = PropTypes.shape({ current: PropTypes.instanceOf(Element) })
Crane.propTypes = {
  slot: element.isRequired,
  sheet: element.isRequired,
  onLand: PropTypes.func.isRequired,
}
