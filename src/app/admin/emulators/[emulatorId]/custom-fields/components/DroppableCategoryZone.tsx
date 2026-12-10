'use client'

import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { FolderOpen, GripVertical, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button, useConfirmDialog } from '@/components/ui'
import { CustomFieldItem } from '@/features/emulators/custom-field-definitions/client/admin/CustomFieldItem'
import { type CustomFieldOutput } from '@/features/emulators/custom-field-definitions/shared/definition.schemas'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { cn } from '@/lib/utils'
import { formatCountLabel } from '@/utils/text'
import { type CustomFieldCategory } from '@orm'
import CategoryFormModal from './CategoryFormModal'

interface Props {
  category: CustomFieldCategory | null
  fields: CustomFieldOutput[]
  emulatorId: string
  onFieldEdit: (field: CustomFieldOutput) => void
  onRefresh: () => void
  isDraggingCategory: boolean
}

export function getCategorySortId(categoryId: string | null) {
  return `category-${categoryId ?? 'uncategorized'}`
}

export function getCategoryDropId(categoryId: string | null) {
  return `category-dropzone-${categoryId ?? 'uncategorized'}`
}

export default function DroppableCategoryZone(props: Props) {
  const confirm = useConfirmDialog()
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const category = props.category
  const name = category?.name ?? 'Uncategorized'

  const { isOver, setNodeRef: setDropRef } = useDroppable({
    id: getCategoryDropId(category?.id ?? null),
    disabled: props.isDraggingCategory,
  })
  const {
    attributes,
    isDragging,
    listeners,
    setNodeRef: setSortRef,
    transform,
    transition,
  } = useSortable({
    id: getCategorySortId(category?.id ?? null),
    disabled: { draggable: !category, droppable: !category || !props.isDraggingCategory },
  })

  function setNodeRef(node: HTMLElement | null) {
    setDropRef(node)
    setSortRef(node)
  }

  const deleteMutation = api.customFieldCategories.delete.useMutation({
    onSuccess: () => {
      toast.success('Category deleted. Its fields are now uncategorized.')
      props.onRefresh()
    },
    onError: (error) => toast.error(error.message),
  })

  async function handleDelete(categoryId: string) {
    const confirmed = await confirm({
      title: 'Delete Category',
      description:
        props.fields.length > 0
          ? `Delete "${name}"? Its ${formatCountLabel('field', props.fields.length)} will become uncategorized.`
          : `Delete "${name}"?`,
      confirmText: 'Delete',
    })
    if (confirmed) deleteMutation.mutate({ id: categoryId })
  }

  return (
    <>
      <div
        ref={setNodeRef}
        style={{
          transform: CSS.Transform.toString(transform),
          transition,
        }}
        className={cn(
          'flex flex-col rounded-lg border-2 bg-white transition-colors dark:bg-gray-800',
          category
            ? 'border-gray-200 dark:border-gray-700'
            : 'border-dashed border-gray-300 dark:border-gray-700',
          isOver &&
            'border-blue-500 bg-blue-50 ring-2 ring-blue-200 dark:border-blue-400 dark:bg-blue-950 dark:ring-blue-900',
          isDragging && 'opacity-30',
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-gray-200 p-3 dark:border-gray-700">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {category && (
              <button
                type="button"
                {...attributes}
                {...listeners}
                aria-label={`Move category ${name}`}
                className="flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none active:cursor-grabbing pointer-coarse:size-11 dark:text-gray-400 dark:hover:bg-gray-700"
              >
                <GripVertical className="size-5" aria-hidden="true" />
              </button>
            )}
            <FolderOpen
              className="size-5 shrink-0 text-gray-500 dark:text-gray-400"
              aria-hidden="true"
            />
            <h3 className="truncate text-lg font-semibold">{name}</h3>
            <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-sm text-gray-600 dark:bg-gray-700 dark:text-gray-300">
              {props.fields.length}
            </span>
          </div>

          {category && (
            <div className="flex shrink-0">
              <Button
                variant="ghost"
                size="sm"
                icon={Pencil}
                onClick={() => setIsEditModalOpen(true)}
                aria-label={`Edit category ${name}`}
                className="pointer-coarse:size-11"
              />
              <Button
                variant="ghost"
                size="sm"
                icon={Trash2}
                onClick={() => handleDelete(category.id)}
                disabled={deleteMutation.isPending}
                aria-label={`Delete category ${name}`}
                className="text-red-600 pointer-coarse:size-11 dark:text-red-400"
              />
            </div>
          )}
        </div>

        <SortableContext
          items={props.fields.map((field) => field.id)}
          strategy={verticalListSortingStrategy}
          disabled={{ droppable: props.isDraggingCategory }}
        >
          {props.fields.length === 0 ? (
            <p className="flex min-h-24 flex-1 items-center justify-center p-4 text-sm text-gray-500 dark:text-gray-400">
              {isOver ? 'Drop the field here' : 'Drag fields here'}
            </p>
          ) : (
            <ul className="space-y-2 p-3 pb-6">
              {props.fields.map((field) => (
                <CustomFieldItem key={field.id} field={field} onEdit={props.onFieldEdit} />
              ))}
            </ul>
          )}
        </SortableContext>
      </div>

      {isEditModalOpen && category && (
        <CategoryFormModal
          emulatorId={props.emulatorId}
          categoryToEdit={category}
          isOpen
          onClose={() => setIsEditModalOpen(false)}
          onSuccess={() => {
            setIsEditModalOpen(false)
            props.onRefresh()
          }}
        />
      )}
    </>
  )
}
