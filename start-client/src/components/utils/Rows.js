import { flushSync } from 'react-dom'
import { useEffect, useRef } from 'react'

const easing = 'cubic-bezier(0.6, 0, 0.2, 1)'
const foldTime = 240

export const isStill = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

// A row folds up against its top edge, like a flap. The negative margin
// closes the gap, so whatever is below follows along.
const frames = row => [
  {
    marginBottom: `-${row.offsetHeight}px`,
    opacity: 0,
    transform: 'perspective(900px) rotateX(-80deg)',
    transformOrigin: 'top',
  },
  {
    marginBottom: getComputedStyle(row).marginBottom,
    opacity: 1,
    transform: 'perspective(900px) rotateX(0deg)',
    transformOrigin: 'top',
  },
]

// Brings a new row into view and puts the cursor in it. The page is shorter
// while the row unfolds, so it can need another nudge afterwards.
export const unfold = row => {
  const show = () => row.scrollIntoView({ block: 'nearest' })
  show()
  row.querySelector('input, select')?.focus({ preventScroll: true })
  if (isStill()) return
  const unfolding = row.animate(frames(row), { duration: 320, easing })
  unfolding.onfinish = show
}

// Stays folded, so the row must be removed or the animation cancelled.
export const foldAway = row =>
  row.animate(frames(row).reverse(), {
    duration: isStill() ? 0 : foldTime,
    easing,
    fill: 'forwards',
  })

// Rows of one list can sit inside a row of another (the fields of an entity).
// Removing an entity renumbers them, so only one list folds at a time.
let busy = null

// For a list whose children are its rows. `add` unfolds the new last row.
// `remove` folds a row away before `action(index)` takes it out of the data.
export default function useRows() {
  const list = useRef(null)
  const folding = useRef(null)

  // Leaving the tab must not cancel a removal.
  useEffect(
    () => () => {
      if (folding.current) {
        clearTimeout(folding.current.timer)
        folding.current.commit()
        folding.current = null
        busy = null
      }
    },
    []
  )

  const finish = () => {
    const { commit, animation, timer } = folding.current
    folding.current = null
    busy = null
    clearTimeout(timer)
    flushSync(commit)
    // The rows are reused for the ones that moved up.
    animation.cancel()
  }

  const add = action => {
    if (folding.current) finish()
    flushSync(action)
    unfold(list.current.lastElementChild)
  }

  const remove = (index, action) => {
    if (busy && busy !== list) return
    let current = index
    if (folding.current) {
      const { index: first } = folding.current
      if (first === index) return
      // Another row is still folding: remove it now and go on with this one.
      finish()
      if (first < index) current -= 1
    }
    busy = list
    folding.current = {
      index: current,
      commit: () => action(current),
      animation: foldAway(list.current.children[current]),
      timer: setTimeout(finish, isStill() ? 0 : foldTime),
    }
  }

  return { list, add, remove }
}
