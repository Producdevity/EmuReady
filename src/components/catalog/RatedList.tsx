import { type ReactNode, type Ref } from 'react'
import { List } from '@/components/ui'

interface Props {
  ref?: Ref<HTMLUListElement>
  children: ReactNode
}

export function RatedList(props: Props) {
  return (
    <List
      ref={props.ref}
      surface="flat"
      className="overflow-hidden xl:grid xl:grid-cols-2 xl:*:nth-2:bg-none"
    >
      {props.children}
    </List>
  )
}
