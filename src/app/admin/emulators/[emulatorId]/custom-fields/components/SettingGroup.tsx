import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { DragHandle } from '@/components/admin'
import { ActionMenu, ActionMenuItem, List } from '@/components/ui'
import { type CustomFieldOutput } from '@/features/emulators/custom-field-definitions/shared/definition.schemas'
import { cn } from '@/lib/utils'
import { getGroupDropId, getGroupSortId } from './drag-ids'
import { SettingRow } from './SettingRow'

interface Props {
  /** Null for the settings without a group, which stay in their place. */
  group: { id: string; name: string } | null
  settings: CustomFieldOutput[]
  openId: string | undefined
  isMovingGroup: boolean
  onOpen: (settingId: string) => void
  onAdd: () => void
  onRename: () => void
  onDelete: () => void
}

export function SettingGroup(props: Props) {
  const { group, settings } = props
  const name = group?.name ?? 'No group'
  const drop = useDroppable({
    id: getGroupDropId(group?.id ?? null),
    disabled: props.isMovingGroup,
  })
  const sortable = useSortable({
    id: getGroupSortId(group?.id ?? 'none'),
    disabled: { draggable: !group, droppable: !group || !props.isMovingGroup },
  })

  return (
    <section
      ref={(node) => {
        drop.setNodeRef(node)
        sortable.setNodeRef(node)
      }}
      aria-label={name}
      style={{
        transform: CSS.Translate.toString(sortable.transform),
        transition: sortable.transition,
      }}
      className={cn('mb-6', sortable.isDragging && 'opacity-30')}
    >
      <div className="mb-2 flex min-h-11 items-center gap-1">
        {group && <DragHandle label={`Move group ${name}`} sortable={sortable} />}
        <h2 className="min-w-0 flex-1 text-section wrap-anywhere">{name}</h2>
        {group && (
          <ActionMenu label={`Actions for group ${name}`} variant="ghost">
            <ActionMenuItem icon={Pencil} label="Rename" onSelect={props.onRename} />
            <ActionMenuItem icon={Plus} label="Add setting" onSelect={props.onAdd} />
            <ActionMenuItem icon={Trash2} label="Delete group" isDanger onSelect={props.onDelete} />
          </ActionMenu>
        )}
      </div>
      <SortableContext
        items={settings.map((setting) => setting.id)}
        strategy={verticalListSortingStrategy}
        disabled={{ droppable: props.isMovingGroup }}
      >
        {settings.length > 0 ? (
          <List
            surface="flat"
            aria-label={name}
            className={cn(drop.isOver && 'ring-2 ring-accent')}
          >
            {settings.map((setting) => (
              <SettingRow
                key={setting.id}
                setting={setting}
                isOpen={props.openId === setting.id}
                onOpen={() => props.onOpen(setting.id)}
              />
            ))}
          </List>
        ) : (
          <p
            className={cn(
              'rounded-list bg-well px-5 py-5 text-soft shadow-sunken',
              drop.isOver && 'ring-2 ring-accent',
            )}
          >
            No settings. Move one here or add one.
          </p>
        )}
      </SortableContext>
    </section>
  )
}
