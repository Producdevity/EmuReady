import { type ReactNode, useId } from 'react'
import { groupBy } from '@/utils/array'
import { useLocalizedDate } from '@/utils/date'

interface Props<TItem> {
  items: readonly TItem[]
  /** Search results are one list, because their months are far apart. */
  isGrouped: boolean
  children: (item: TItem) => ReactNode
}

/** The rows of one card, with a small heading for each month. */
export function MonthList<TItem extends { createdAt: Date }>(props: Props<TItem>) {
  const id = useId()
  const { formatMonthYear } = useLocalizedDate()

  if (!props.isGrouped) {
    return (
      <ul className="inset-lines rounded-[inherit]">
        {props.items.map((item) => props.children(item))}
      </ul>
    )
  }

  return [...groupBy(props.items, (item) => formatMonthYear(item.createdAt))].map(
    ([month, items], index) => (
      <section key={month} aria-labelledby={`${id}-${index}`}>
        <h2
          id={`${id}-${index}`}
          className="px-4 pt-4 pb-1 text-sm font-semibold text-soft desk:px-5"
        >
          {month}
        </h2>
        <ul className="inset-lines">{items.map((item) => props.children(item))}</ul>
      </section>
    ),
  )
}
