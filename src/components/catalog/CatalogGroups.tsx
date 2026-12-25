import { type ReactNode } from 'react'
import { List } from '@/components/ui'
import { getFirstLetter } from './first-letter'

interface Props<TItem> {
  items: readonly TItem[]
  /** Items next to each other with the same heading form one group. */
  getHeading: (item: TItem) => string
  /** How many items a heading has in all, also on other pages. */
  totals?: ReadonlyMap<string, number>
  children: (item: TItem) => ReactNode
}

export function CatalogGroups<TItem>(props: Props<TItem>) {
  const groups = Map.groupBy(props.items, props.getHeading)

  return (
    <div className="space-y-6">
      {[...groups].map(([heading, items]) => (
        <section key={heading} data-letter={getFirstLetter(heading)} aria-label={heading}>
          <h2 className="mb-2.5 px-1 text-lg font-semibold">
            {heading}
            {props.totals?.has(heading) && (
              <span className="ml-2 font-normal text-soft tabular-nums">
                {props.totals.get(heading)}
              </span>
            )}
          </h2>
          <List surface="flat">{items.map((item) => props.children(item))}</List>
        </section>
      ))}
    </div>
  )
}
