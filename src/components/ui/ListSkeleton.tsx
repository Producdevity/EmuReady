import { List } from './List'
import { Skeleton } from './Skeleton'

interface Props {
  rows: number
}

export function ListSkeleton(props: Props) {
  return (
    <List aria-hidden>
      {Array.from({ length: props.rows }, (_, index) => (
        <li key={index} className="flex min-h-16 flex-col justify-center gap-2 px-4 py-3 desk:px-5">
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="h-3.5 w-3/5" />
        </li>
      ))}
    </List>
  )
}
