import { type RefObject, useEffect } from 'react'

const SAME_LINE = 4

function centerOf(element: Element) {
  const { left, top, width, height } = element.getBoundingClientRect()
  return { x: left + width / 2, y: top + height / 2 }
}

function findNext(items: HTMLElement[], current: HTMLElement, key: string) {
  const index = items.indexOf(current)
  const from = centerOf(current)

  if (key === 'Home') return items[0]
  if (key === 'End') return items.at(-1)
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const beside = items[index + (key === 'ArrowRight' ? 1 : -1)]
    return beside && Math.abs(centerOf(beside).y - from.y) <= SAME_LINE ? beside : undefined
  }

  const direction = key === 'ArrowDown' ? 1 : -1
  const ahead = items
    .map((item) => ({ item, center: centerOf(item) }))
    .filter(({ center }) => (center.y - from.y) * direction > SAME_LINE)
  const nearest = Math.min(...ahead.map(({ center }) => Math.abs(center.y - from.y)))
  return ahead
    .filter(({ center }) => Math.abs(center.y - from.y) <= nearest + SAME_LINE)
    .sort((a, b) => Math.abs(a.center.x - from.x) - Math.abs(b.center.x - from.x))[0]?.item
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
