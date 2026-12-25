import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { DragHandle } from '@/components/admin'
import { Badge } from '@/components/ui'
import { type CustomFieldOutput } from '@/features/emulators/custom-field-definitions/shared/definition.schemas'
import { CUSTOM_FIELD_TYPE_LABELS } from '@/features/emulators/shared/custom-field-types'
import { cn } from '@/lib/utils'

interface Props {
  setting: CustomFieldOutput
  isOpen: boolean
  onOpen: () => void
}

export function SettingRow(props: Props) {
  const { setting } = props
  const sortable = useSortable({ id: setting.id })

  return (
    <li
      ref={sortable.setNodeRef}
      style={{
        transform: CSS.Translate.toString(sortable.transform),
        transition: sortable.transition,
      }}
      className={cn(
        'flex min-h-14 items-center gap-1 pr-4 pl-1.5 first:rounded-t-[inherit] last:rounded-b-[inherit]',
        props.isOpen ? 'desk:bg-accent/10' : 'hover:bg-accent/5',
        sortable.isDragging && 'opacity-20',
      )}
    >
      <DragHandle label={`Move ${setting.label}`} sortable={sortable} />
      <button
        type="button"
        onClick={props.onOpen}
        aria-pressed={props.isOpen}
        className={cn(
          'min-h-14 min-w-0 flex-1 cursor-pointer py-2 text-left font-semibold wrap-anywhere',
          props.isOpen && 'desk:text-accent',
        )}
      >
        {setting.label}
      </button>
      {setting.isRequired && <Badge variant="primary">Required</Badge>}
      <span className="shrink-0 pl-2 text-soft">{CUSTOM_FIELD_TYPE_LABELS[setting.type]}</span>
    </li>
  )
}
