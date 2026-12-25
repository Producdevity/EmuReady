'use client'

import { useRouter } from 'next/navigation'
import { Select } from './form'
import { List } from './List'
import { ListRow } from './ListRow'

interface MenuItem {
  title: string
  href: string
}

interface Props {
  label: string
  items: MenuItem[]
  /** The `href` of the item the reader is at. */
  current: string
}

/** Leads to the parts of a page or to its sibling pages: a list beside it, a picker on phones. */
export function PageMenu(props: Props) {
  const router = useRouter()

  return (
    <nav aria-label={props.label} className="desk:sticky desk:top-(--header-height) desk:pt-1">
      <List className="max-desk:hidden desk:max-h-[calc(100dvh-var(--header-height)-2rem)] desk:overflow-y-auto">
        {props.items.map((item) => (
          <ListRow
            key={item.href}
            title={item.title}
            href={item.href}
            isSelected={item.href === props.current}
          />
        ))}
      </List>
      <Select
        label={props.label}
        hideLabel
        options={props.items.map((item) => ({ value: item.href, label: item.title }))}
        value={props.current}
        onChange={(href) => router.push(href)}
        className="desk:hidden"
      />
    </nav>
  )
}
