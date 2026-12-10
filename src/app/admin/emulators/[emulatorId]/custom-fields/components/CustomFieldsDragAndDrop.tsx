'use client'

import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  rectIntersection,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable'
import { GripVertical, PlusCircle } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui'
import {
  applyFieldOrder,
  getCategoryFields,
  moveField,
} from '@/features/emulators/custom-field-definitions/client/admin/field-order'
import { type CustomFieldOutput } from '@/features/emulators/custom-field-definitions/shared/definition.schemas'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import CategoryFormModal from './CategoryFormModal'
import DroppableCategoryZone, {
  getCategoryDropId,
  getCategorySortId,
} from './DroppableCategoryZone'

interface Props {
  emulatorId: string
  fields: CustomFieldOutput[]
  categories: RouterOutput['customFieldCategories']['getByEmulator']
  onFieldEdit: (field: CustomFieldOutput) => void
  onRefresh: () => void
}

export default function CustomFieldsDragAndDrop(props: Props) {
  const utils = api.useUtils()
  const [activeId, setActiveId] = useState<string | null>(null)
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false)
  const query = { emulatorId: props.emulatorId }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 3 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const reorderFieldsMutation = api.customFieldDefinitions.reorder.useMutation({
    scope: { id: 'custom-field-order' },
    onMutate: async (order) => {
      await utils.customFieldDefinitions.getByEmulator.cancel(query)
      utils.customFieldDefinitions.getByEmulator.setData(
        query,
        (fields) => fields && applyFieldOrder(fields, order),
      )
    },
    onError: (error) => toast.error(error.message),
    onSettled: () => {
      const isLast = utils.customFieldDefinitions.reorder.isMutating() === 1
      if (isLast) return utils.customFieldDefinitions.getByEmulator.invalidate(query)
    },
  })

  const reorderCategoriesMutation = api.customFieldCategories.updateOrder.useMutation({
    scope: { id: 'custom-field-category-order' },
    onMutate: async (order) => {
      await utils.customFieldCategories.getByEmulator.cancel(query)
      const positions = new Map(order.map((category) => [category.id, category.displayOrder]))
      utils.customFieldCategories.getByEmulator.setData(query, (categories) =>
        categories?.map((category) => ({
          ...category,
          displayOrder: positions.get(category.id) ?? category.displayOrder,
        })),
      )
    },
    onError: (error) => toast.error(error.message),
    onSettled: () => {
      const isLast = utils.customFieldCategories.updateOrder.isMutating() === 1
      if (isLast) return utils.customFieldCategories.getByEmulator.invalidate(query)
    },
  })

  const categories = [...props.categories].sort((a, b) => a.displayOrder - b.displayOrder)
  const uncategorizedFields = getCategoryFields(props.fields, null)
  const activeField = props.fields.find((field) => field.id === activeId)
  const activeCategory = categories.find((category) => getCategorySortId(category.id) === activeId)

  function moveCategory(overId: string) {
    const from = categories.findIndex((category) => getCategorySortId(category.id) === activeId)
    const to = categories.findIndex((category) => getCategorySortId(category.id) === overId)
    if (from === -1 || to === -1 || from === to) return
    reorderCategoriesMutation.mutate(
      arrayMove(categories, from, to).map((category, displayOrder) => ({
        id: category.id,
        displayOrder,
      })),
    )
  }

  function getDropTarget(overId: string) {
    const overField = props.fields.find((field) => field.id === overId)
    if (overField) return { categoryId: overField.categoryId, overFieldId: overField.id }
    if (overId === getCategoryDropId(null)) return { categoryId: null }
    const category = categories.find((item) => getCategoryDropId(item.id) === overId)
    return category ? { categoryId: category.id } : null
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null)
    if (!event.over) return
    const overId = String(event.over.id)
    if (activeCategory) return moveCategory(overId)

    const target = getDropTarget(overId)
    const order = target && moveField(props.fields, String(event.active.id), target)
    if (order) reorderFieldsMutation.mutate({ emulatorId: props.emulatorId, ...order })
  }

  return (
    <>
      <DndContext
        id="custom-fields"
        sensors={sensors}
        collisionDetection={rectIntersection}
        onDragStart={(event) => setActiveId(String(event.active.id))}
        onDragCancel={() => setActiveId(null)}
        onDragEnd={handleDragEnd}
      >
        <div className="space-y-6">
          <section>
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2 className="text-2xl font-bold">Categories</h2>
              <Button icon={PlusCircle} onClick={() => setIsCategoryModalOpen(true)} size="sm">
                Create Category
              </Button>
            </div>

            <SortableContext
              items={categories.map((category) => getCategorySortId(category.id))}
              strategy={rectSortingStrategy}
            >
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {categories.map((category) => (
                  <DroppableCategoryZone
                    key={category.id}
                    category={category}
                    fields={getCategoryFields(props.fields, category.id)}
                    emulatorId={props.emulatorId}
                    onFieldEdit={props.onFieldEdit}
                    onRefresh={props.onRefresh}
                    isDraggingCategory={Boolean(activeCategory)}
                  />
                ))}
              </div>
            </SortableContext>
          </section>

          {(uncategorizedFields.length > 0 || activeField) && (
            <section>
              <h2 className="mb-4 text-xl font-bold">Uncategorized Fields</h2>
              <DroppableCategoryZone
                category={null}
                fields={uncategorizedFields}
                emulatorId={props.emulatorId}
                onFieldEdit={props.onFieldEdit}
                onRefresh={props.onRefresh}
                isDraggingCategory={Boolean(activeCategory)}
              />
            </section>
          )}

          {props.fields.length === 0 && (
            <div className="rounded-lg border-2 border-dashed border-gray-300 py-12 text-center dark:border-gray-700">
              <p className="text-lg text-gray-600 dark:text-gray-400">
                No custom fields defined yet.
              </p>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                Create a custom field to get started.
              </p>
            </div>
          )}
        </div>

        <DragOverlay dropAnimation={null}>
          {(activeCategory || activeField) && (
            <div className="flex max-w-xs cursor-grabbing items-center gap-2 rounded-lg border-2 border-blue-500 bg-white p-3 shadow-2xl dark:border-blue-400 dark:bg-gray-800">
              <GripVertical className="size-5 shrink-0 text-gray-400" aria-hidden="true" />
              <span className="truncate font-medium">
                {activeCategory?.name ?? activeField?.label}
              </span>
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {isCategoryModalOpen && (
        <CategoryFormModal
          emulatorId={props.emulatorId}
          categoryToEdit={null}
          isOpen
          onClose={() => setIsCategoryModalOpen(false)}
          onSuccess={() => {
            setIsCategoryModalOpen(false)
            props.onRefresh()
          }}
        />
      )}
    </>
  )
}
