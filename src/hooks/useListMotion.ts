import { type RefObject, useLayoutEffect, useRef } from 'react'
import { animate } from '@/utils/animate'

const SLIDE = { duration: 320, easing: 'cubic-bezier(0.3, 0, 0.1, 1)' }
const ARRIVE = { duration: 220, easing: 'ease-out', fill: 'backwards' } as const

const NEW_ITEMS = {
  grid: { wait: 90, step: 16, most: 200 },
  rows: { wait: 0, step: 12, most: 120 },
}

interface Places {
  width: number
  byId: Map<string, { left: number; top: number }>
}

/**
 * Lets the items of a list, each with its ID in `data-item`, move to their new places. In a grid an
 * item slides within its row; one that changes the row appears there, so items never cross.
 */
export function useListMotion(
  listRef: RefObject<HTMLElement | null>,
  ids: readonly string[],
  layout: keyof typeof NEW_ITEMS,
) {
  const placesRef = useRef<Places | null>(null)
  const key = ids.join()

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const items = [...list.querySelectorAll<HTMLElement>('[data-item]')]
    const before = placesRef.current
    const { wait, step, most } = NEW_ITEMS[layout]
    placesRef.current = {
      width: list.clientWidth,
      byId: new Map(
        items.map((item) => [
          item.dataset.item ?? '',
          { left: item.offsetLeft, top: item.offsetTop },
        ]),
      ),
    }
    if (!before || before.width !== list.clientWidth) return

    let newItems = 0
    for (const item of items) {
      const place = before.byId.get(item.dataset.item ?? '')
      if (!place) {
        const delay = Math.min(wait + newItems * step, most)
        animate(item, [{ opacity: 0, transform: 'translateY(8px)' }, {}], { ...ARRIVE, delay })
        newItems += 1
      } else if (layout === 'grid' && place.top !== item.offsetTop) {
        animate(item, [{ opacity: 0 }, {}], { ...ARRIVE, delay: 140 })
      } else if (layout === 'grid' && place.left !== item.offsetLeft) {
        const shift = place.left - item.offsetLeft
        animate(item, [{ transform: `translateX(${shift}px)` }, {}], SLIDE)
      }
    }
  }, [key, layout, listRef])
}
