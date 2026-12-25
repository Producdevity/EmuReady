import { type ReactNode, useId } from 'react'
import { groupBy } from '@/utils/array'
import { List } from './List'

interface Props<TItem> {
  items: readonly TItem[]
  /** Items next to each other with the same heading form one group. */
  getHeading: (item: TItem) => string
  surface?: 'card' | 'flat'
  children: (item: TItem) => ReactNode
}

/** Lists under small headings, such as the days of a timeline. */
export function GroupedList<TItem>(props: Props<TItem>) {
  const id = useId()
  const groups = [...groupBy(props.items, props.getHeading)]

  return (
    <div className="space-y-6">
      {groups.map(([heading, items], index) => (
        <section key={heading} aria-labelledby={`${id}-${index}`}>
          <h2 id={`${id}-${index}`} className="mb-2.5 px-1 font-semibold">
            {heading}
          </h2>
          <List surface={props.surface}>{items.map((item) => props.children(item))}</List>
        </section>
      ))}
    </div>
  )
}
