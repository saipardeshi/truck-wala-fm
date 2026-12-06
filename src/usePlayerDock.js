import { useLayoutEffect } from 'react'

/**
 * Keeps the YouTube player (`dockRef`) laid exactly over the screen box of
 * the current view (`slot`). The player itself never moves in the DOM, since
 * moving an <iframe> reloads it; only its position changes, so switching
 * views doesn't stop the song.
 *
 * The dock is absolutely positioned inside `containerRef` (which must be
 * `position: relative`), so it scrolls with the page on its own. The slot can
 * still move inside the page without anything changing size (a line of text
 * above it wraps, a panel opens), so its place is checked once per frame and
 * the dock is only touched when it actually moved.
 */
export function usePlayerDock(slot, containerRef, dockRef) {
  useLayoutEffect(() => {
    const container = containerRef.current
    const dock = dockRef.current
    if (!container || !dock) return
    if (!slot) {
      dock.style.visibility = 'hidden'
      return
    }

    let placed = ''
    const place = () => {
      const outer = container.getBoundingClientRect()
      const box = slot.getBoundingClientRect()
      // Inside the slot's border, with its rounded corners.
      const left = box.left - outer.left + slot.clientLeft
      const top = box.top - outer.top + slot.clientTop
      const key = `${left} ${top} ${slot.clientWidth} ${slot.clientHeight}`
      if (key === placed) return
      placed = key
      const radius = parseFloat(getComputedStyle(slot).borderTopLeftRadius) || 0
      Object.assign(dock.style, {
        left: `${left}px`,
        top: `${top}px`,
        width: `${slot.clientWidth}px`,
        height: `${slot.clientHeight}px`,
        borderRadius: `${Math.max(0, radius - slot.clientLeft)}px`,
        visibility: 'visible',
      })
    }

    // Placed before the first paint, then kept in step.
    place()
    let frame = requestAnimationFrame(function follow() {
      place()
      frame = requestAnimationFrame(follow)
    })
    return () => cancelAnimationFrame(frame)
  }, [slot, containerRef, dockRef])
}
