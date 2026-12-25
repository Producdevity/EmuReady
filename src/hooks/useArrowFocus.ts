import { type RefObject, useEffect } from 'react'

interface Place {
  item: HTMLElement
  x: number
  y: number
  top: number
  bottom: number
}

function placeOf(item: HTMLElement): Place {
  const { left, top, width, height } = item.getBoundingClientRect()
  return { item, x: left + width / 2, y: top + height / 2, top, bottom: top + height }
}

/** Items of one line can differ in height, such as a cover with a title of two lines. */
function isSameLine(a: Place, b: Place) {
  return (a.y > b.top && a.y < b.bottom) || (b.y > a.top && b.y < a.bottom)
}

function closest(places: Place[], distance: (place: Place) => number): Place | undefined {
  return places.toSorted((a, b) => distance(a) - distance(b))[0]
}

function findNext(items: HTMLElement[], current: HTMLElement, key: string) {
  if (key === 'Home') return items[0]
  if (key === 'End') return items.at(-1)

  const from = placeOf(current)
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const beside = items[items.indexOf(current) + (key === 'ArrowRight' ? 1 : -1)]
    return beside && isSameLine(placeOf(beside), from) ? beside : undefined
  }

  const direction = key === 'ArrowDown' ? 1 : -1
  const ahead = items
    .map(placeOf)
    .filter((place) => (place.y - from.y) * direction > 0 && !isSameLine(place, from))
  const nearest = closest(ahead, (place) => Math.abs(place.y - from.y))
  if (!nearest) return undefined
  const line = ahead.filter((place) => isSameLine(place, nearest))
  return closest(line, (place) => Math.abs(place.x - from.x))?.item
}

const KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'])

/** Arrow keys, Home and End move the focus between the matching elements, by where they stand. */
export function useArrowFocus(ref: RefObject<HTMLElement | null>, selector: string) {
  useEffect(() => {
    const container = ref.current
    if (!container) return

    function handleKeyDown(this: HTMLElement, event: KeyboardEvent) {
      if (
        !KEYS.has(event.key) ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      ) {
        return
      }
      const items = [...this.querySelectorAll<HTMLElement>(selector)]
      const current = items.find((item) => item === event.target)
      const next = current && findNext(items, current, event.key)
      if (!next) return
      event.preventDefault()
      next.focus()
    }

    container.addEventListener('keydown', handleKeyDown)
    return () => container.removeEventListener('keydown', handleKeyDown)
  }, [ref, selector])
}
