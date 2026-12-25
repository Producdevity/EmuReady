import { type ReactNode } from 'react'
import { groupBy } from '@/utils/array'
import { CatalogGroup } from './CatalogGroup'
import { getFirstLetter } from './first-letter'

interface Props<TItem> {
  items: readonly TItem[]
  /** Items next to each other with the same heading form one group. */
  getHeading: (item: TItem) => string
  /** How many items a heading has in all, also on other pages. */
  totals?: ReadonlyMap<string, number>
  /** Groups above the others, such as the devices of the viewer. */
  before?: ReactNode
  children: (item: TItem) => ReactNode
}

export function CatalogGroups<TItem>(props: Props<TItem>) {
  const groups = groupBy(props.items, props.getHeading)

  return (
    <div className="space-y-6">
      {props.before}
      {[...groups].map(([heading, items]) => (
        <CatalogGroup
          key={heading}
          title={heading}
          total={props.totals?.get(heading)}
          letter={getFirstLetter(heading)}
        >
          {items.map((item) => props.children(item))}
        </CatalogGroup>
      ))}
    </div>
  )
}
