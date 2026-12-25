import { type useSortable } from '@dnd-kit/sortable'
import { GripVertical } from 'lucide-react'

interface Props {
  /** What it moves, for example "Move Resolution". */
  label: string
  sortable: Pick<ReturnType<typeof useSortable>, 'attributes' | 'listeners'>
}

export function DragHandle(props: Props) {
  return (
    <button
      type="button"
      {...props.sortable.attributes}
      {...props.sortable.listeners}
      aria-label={props.label}
      className="grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-control text-soft hover:text-ink active:cursor-grabbing pointer-coarse:size-11"
    >
      <GripVertical aria-hidden className="size-5" />
    </button>
  )
}
