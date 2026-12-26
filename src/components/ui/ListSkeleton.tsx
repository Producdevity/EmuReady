import { List } from './List'
import { Skeleton } from './Skeleton'

interface Props {
  rows: number
  /** For rows that start with the cover of a game, which makes them higher. */
  hasCovers?: boolean
}

export function ListSkeleton(props: Props) {
  return (
    <List aria-hidden>
      {Array.from({ length: props.rows }, (_, index) => (
        <li key={index} className="flex min-h-16 items-center gap-3.5 px-4 py-3 desk:px-5">
          {props.hasCovers && <Skeleton className="aspect-3/4 w-11 shrink-0 rounded-tag" />}
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3.5 w-3/5" />
          </div>
        </li>
      ))}
    </List>
  )
}
