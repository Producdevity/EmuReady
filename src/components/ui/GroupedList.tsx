import { type ReactNode, useId } from 'react'
import { groupBy } from '@/utils/array'
import { List } from './List'

interface Props<TItem> {
  items: readonly TItem[]
  getHeading: (item: TItem) => string
  surface?: 'card' | 'flat'
  children: (item: TItem) => ReactNode
}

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
