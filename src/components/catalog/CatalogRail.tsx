import { type MouseEvent, useEffect, useId, useRef } from 'react'
import { ChoicePad } from '@/components/ui/ChoicePad'
import { cn } from '@/lib/utils'
import { shouldOpenInNewTab } from '@/utils/navigation-events'
import { prefersLessMotion } from '@/utils/prefers-less-motion'

export interface RailItem {
  id: string
  label: string
  /** Stands in the strip of a phone. */
  shortLabel?: string
  count: number
  href: string
}

interface Props {
  label: string
  items: readonly RailItem[]
  activeId: string | null
  /** What the active item is: a part of this page, or the list that the page shows. */
  current: 'location' | 'page'
  onPick: (id: string) => void
  className?: string
}

/** The parts of a long list with their sizes: a column beside it, or a strip above it on a phone. */
export function CatalogRail(props: Props) {
  const { activeId } = props
  const padId = useId()
  const listRef = useRef<HTMLUListElement>(null)
  const activeRef = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    if (activeId && listRef.current && activeRef.current) {
      scrollInto(listRef.current, activeRef.current)
    }
  }, [activeId])

  function pick(event: MouseEvent, id: string) {
    if (shouldOpenInNewTab(event)) return
    event.preventDefault()
    props.onPick(id)
  }

  return (
    <nav aria-label={props.label} className={cn('min-h-0', props.className)}>
      <ul
        ref={listRef}
        className="relative -m-2 flex scrollbar-hide gap-1 overflow-auto p-2 desk:max-h-full desk:flex-col desk:gap-0 desk:-mx-3 desk:px-3"
      >
        {props.items.map((item) => {
          const isActive = item.id === activeId
          return (
            <li key={item.id} className="shrink-0">
              <a
                ref={isActive ? activeRef : undefined}
                href={item.href}
                aria-current={isActive ? props.current : undefined}
                onClick={(event) => pick(event, item.id)}
                className={cn(
                  'relative isolate flex min-h-11 items-center gap-2.5 rounded-control px-3.5 py-1.5 transition-colors desk:pr-3.5',
                  isActive ? 'font-semibold text-ink' : 'font-medium text-soft hover:text-ink',
                )}
              >
                {isActive && <ChoicePad layoutId={padId} />}
                <span className="flex-1 max-desk:whitespace-nowrap">
                  {item.shortLabel ? (
                    <>
                      <span className="desk:hidden">{item.shortLabel}</span>
                      <span className="max-desk:hidden">{item.label}</span>
                    </>
                  ) : (
                    item.label
                  )}
                </span>
                <span className="text-sm tabular-nums">{item.count.toLocaleString('en')}</span>
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** Only moves the list itself, never the page around it. */
function scrollInto(list: HTMLElement, item: HTMLElement) {
  const isStrip = list.scrollWidth > list.clientWidth
  list.scrollTo({
    left: isStrip ? item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2 : 0,
    top: isStrip ? 0 : item.offsetTop - (list.clientHeight - item.offsetHeight) / 2,
    behavior: prefersLessMotion() ? 'auto' : 'smooth',
  })
}
