import { type PropsWithChildren, useEffect, useRef } from 'react'
import { animate } from '@/utils/animate'

interface Props extends PropsWithChildren {
  /** Where in the window the row stands that opened the panel. */
  openedAt: number | null
}

/** Grows from the row that was pressed until it covers the filter column. */
export function PanelOverColumn(props: Props) {
  const { openedAt } = props
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const area = ref.current
    if (!area || openedAt === null) return
    const { top, bottom } = area.getBoundingClientRect()
    const above = Math.max(0, openedAt - top - 30)
    const below = Math.max(0, bottom - openedAt - 30)
    animate(
      area,
      [{ clipPath: `inset(${above}px 0 ${below}px round 1.625rem)`, opacity: 0.4 }, {}],
      { duration: 240, easing: 'cubic-bezier(0.3, 0, 0.1, 1)' },
    )
  }, [openedAt])

  return (
    <div ref={ref} className="absolute inset-x-0 top-0 bottom-0 flex flex-col px-4.5 pt-1.5 pb-5">
      {props.children}
    </div>
  )
}
