import { type PropsWithChildren } from 'react'
import { cn } from '@/lib/utils'

interface Props extends PropsWithChildren {
  /** A filter panel stands beside the grid. */
  isNarrow: boolean
}

export function GameGrid(props: Props) {
  return (
    <ul
      className={cn(
        'grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3',
        props.isNarrow
          ? 'desk:grid-cols-2 xl:grid-cols-3'
          : 'desk:grid-cols-4 desk:gap-x-5.5 desk:gap-y-7 xl:grid-cols-6',
      )}
    >
      {props.children}
    </ul>
  )
}
