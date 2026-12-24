'use client'

import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Pencil, Trash2 } from 'lucide-react'
import { Badge, Button, useConfirmDialog } from '@/components/ui'
import { type CustomFieldOutput } from '@/features/emulators/custom-field-definitions/shared/definition.schemas'
import { CUSTOM_FIELD_TYPE_LABELS } from '@/features/emulators/shared/custom-field-types'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { cn } from '@/lib/utils'
import { CustomFieldType } from '@orm'

const typeColors: Record<CustomFieldType, string> = {
  [CustomFieldType.TEXT]: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200',
  [CustomFieldType.TEXTAREA]:
    'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-200',
  [CustomFieldType.URL]: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-200',
  [CustomFieldType.BOOLEAN]:
    'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-200',
  [CustomFieldType.SELECT]: 'bg-pink-100 text-pink-700 dark:bg-pink-900 dark:text-pink-200',
  [CustomFieldType.RANGE]: 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-200',
}

interface Props {
  field: CustomFieldOutput
  onEdit: (field: CustomFieldOutput) => void
}

export function CustomFieldItem(props: Props) {
  const confirm = useConfirmDialog()
  const utils = api.useUtils()
  const { attributes, isDragging, listeners, setNodeRef, transform, transition } = useSortable({
    id: props.field.id,
  })

  const deleteMutation = api.customFieldDefinitions.delete.useMutation({
    onSuccess: () => toast.success('Custom field deleted'),
    onError: (error) => toast.error(error.message),
    onSettled: () =>
      utils.customFieldDefinitions.getByEmulator.invalidate({ emulatorId: props.field.emulatorId }),
  })

  async function handleDelete() {
    const confirmed = await confirm({
      title: 'Delete Custom Field',
      description: `Delete "${props.field.label}"? You can't undo this. A field that reports already use can't be deleted.`,
      confirmText: 'Delete',
    })
    if (confirmed) deleteMutation.mutate({ id: props.field.id })
  }

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(
        'flex items-center gap-2 rounded-lg border border-gray-200 bg-white p-2 transition-colors hover:border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:hover:border-gray-600',
        isDragging && 'opacity-20',
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Move ${props.field.label}`}
        className="flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none active:cursor-grabbing pointer-coarse:size-11 dark:text-gray-400 dark:hover:bg-gray-800"
      >
        <GripVertical className="size-5" />
      </button>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="font-medium break-words text-gray-900 dark:text-gray-100">
            {props.field.label}
          </h4>
          {props.field.isRequired && (
            <Badge variant="danger" size="sm">
              Required
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <code className="rounded bg-gray-100 px-1.5 py-0.5 text-sm break-all text-gray-600 dark:bg-gray-800 dark:text-gray-400">
            {props.field.name}
          </code>
          <Badge size="sm" className={typeColors[props.field.type]}>
            {CUSTOM_FIELD_TYPE_LABELS[props.field.type]}
          </Badge>
        </div>
      </div>

      <div className="flex shrink-0">
        <Button
          variant="ghost"
          size="sm"
          icon={Pencil}
          onClick={() => props.onEdit(props.field)}
          aria-label={`Edit ${props.field.label}`}
          className="pointer-coarse:size-11"
        />
        <Button
          variant="ghost"
          size="sm"
          icon={Trash2}
          onClick={handleDelete}
          disabled={deleteMutation.isPending}
          aria-label={`Delete ${props.field.label}`}
          className="text-red-600 pointer-coarse:size-11 dark:text-red-400"
        />
      </div>
    </li>
  )
}
