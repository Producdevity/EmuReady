import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { DragHandle } from './DragHandle'

interface Props {
  id: string
  /** Names the row, for example "Resolution". */
  name: string
  className?: string
  children: (handle: ReactNode) => ReactNode
}

export function SortableRow(props: Props) {
  const sortable = useSortable({ id: props.id })

  return (
    <li
      ref={sortable.setNodeRef}
      style={{
        transform: CSS.Translate.toString(sortable.transform),
        transition: sortable.transition,
      }}
      className={cn(props.className, sortable.isDragging && 'relative z-1 opacity-50')}
    >
      {props.children(<DragHandle label={`Move ${props.name}`} sortable={sortable} />)}
    </li>
  )
}
