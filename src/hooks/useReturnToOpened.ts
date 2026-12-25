import { useEffect, useRef } from 'react'
import { animate } from '@/utils/animate'
import { shouldOpenInNewTab } from '@/utils/navigation-events'
import useMounted from './useMounted'

const HISTORY_KEY = 'openedItem'

function readOpened(): string | null {
  const state: unknown = window.history.state
  if (typeof state !== 'object' || state === null || !(HISTORY_KEY in state)) return null
  return typeof state.openedItem === 'string' ? state.openedItem : null
}

function writeOpened(id: string | undefined) {
  window.history.replaceState({ ...window.history.state, [HISTORY_KEY]: id }, '')
}

/**
 * Back from a page returns to the item of the list that led there, marks it and gives it the focus.
 * Each item has its ID in `data-item`. The mark reaches `spread` pixels over the edges of the item.
 */
export function useReturnToOpened<TList extends HTMLElement>(hasItems: boolean, spread = 0) {
  const listRef = useRef<TList>(null)
  const isMounted = useMounted()

  useEffect(() => {
    const id = readOpened()
    // A list from the server can still give way to another one.
    if (!isMounted || !hasItems || !id) return
    writeOpened(undefined)
    const item = listRef.current?.querySelector(`[data-item="${CSS.escape(id)}"]`)
    item?.querySelector('a')?.focus()
    const color = 'color-mix(in srgb, var(--accent) 16%, transparent)'
    const mark = { backgroundColor: color, boxShadow: `0 0 0 ${spread}px ${color}` }
    if (item) animate(item, [mark, { ...mark, offset: 0.35 }, {}], 1600)
  }, [hasItems, isMounted, spread])

  useEffect(() => {
    const list = listRef.current

    function handleClick(event: MouseEvent) {
      if (!(event.target instanceof Element) || shouldOpenInNewTab(event)) return
      if (!event.target.closest('a')) return
      writeOpened(event.target.closest<HTMLElement>('[data-item]')?.dataset.item)
    }

    // Before the link starts the navigation.
    list?.addEventListener('click', handleClick, { capture: true })
    return () => list?.removeEventListener('click', handleClick, { capture: true })
  }, [])

  return listRef
}
