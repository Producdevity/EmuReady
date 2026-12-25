import { type ReactNode } from 'react'
import { List } from '@/components/ui'

interface Props {
  title: string
  /** How many entries belong here in all, also on other pages. */
  total?: number
  /** The letter under which the group is found. */
  letter?: string
  children: ReactNode
}

export function CatalogGroup(props: Props) {
  return (
    <section data-letter={props.letter} aria-label={props.title}>
      <h2 className="mb-2.5 px-1 text-lg font-semibold">
        {props.title}
        {props.total !== undefined && (
          <span className="ml-2 font-normal text-soft tabular-nums">{props.total}</span>
        )}
      </h2>
      <List surface="flat">{props.children}</List>
    </section>
  )
}
