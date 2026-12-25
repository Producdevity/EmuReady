import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { type ReactNode } from 'react'
import { List } from '@/components/ui'
import { getDragAnnouncements } from './drag-announcements'
import { SortableRow } from './SortableRow'

interface Props<TItem extends { key: string }> {
  /** Names the list and keeps its ids the same on the server and the client. */
  id: string
  label: string
  items: readonly TItem[]
  getName: (item: TItem, index: number) => string
  onMove: (from: number, to: number) => void
  renderItem: (item: TItem, index: number, handle: ReactNode) => ReactNode
}

/** A list whose rows move with the mouse, a finger or the keyboard. */
export function SortableList<TItem extends { key: string }>(props: Props<TItem>) {
  const { items, getName } = props
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 3 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const findIndex = (key: unknown) => items.findIndex((item) => item.key === key)

  return (
    <DndContext
      id={props.id}
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{
        announcements: getDragAnnouncements((key) => {
          const index = findIndex(key)
          const item = items[index]
          return item && getName(item, index)
        }),
      }}
      onDragEnd={({ active, over }) => {
        const from = findIndex(active.id)
        const to = findIndex(over?.id)
        if (from !== -1 && to !== -1 && from !== to) props.onMove(from, to)
      }}
    >
      <SortableContext items={items.map((item) => item.key)} strategy={verticalListSortingStrategy}>
        <List surface="flat" aria-label={props.label}>
          {items.map((item, index) => (
            <SortableRow key={item.key} id={item.key} name={getName(item, index)}>
              {(handle) => props.renderItem(item, index, handle)}
            </SortableRow>
          ))}
        </List>
      </SortableContext>
    </DndContext>
  )
}
