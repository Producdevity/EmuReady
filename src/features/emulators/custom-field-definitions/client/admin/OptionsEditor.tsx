'use client'

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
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
import { Plus } from 'lucide-react'
import { useFieldArray, useFormContext, useFormState } from 'react-hook-form'
import { Button } from '@/components/ui'
import { type FieldFormValues } from './field-form'
import { OptionRow } from './OptionRow'

export function OptionsEditor() {
  const { control } = useFormContext<FieldFormValues>()
  const options = useFieldArray({ control, name: 'options' })
  const { errors } = useFormState({ control, name: 'options' })
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const error = errors.options?.root?.message ?? errors.options?.message

  function handleDragEnd(event: DragEndEvent) {
    if (!event.over || event.active.id === event.over.id) return
    const from = options.fields.findIndex((option) => option.id === event.active.id)
    const to = options.fields.findIndex((option) => option.id === event.over?.id)
    if (from !== -1 && to !== -1) options.move(from, to)
  }

  return (
    <fieldset className="min-w-0 space-y-3 rounded-xl border border-gray-200 p-4 dark:border-gray-700">
      <legend className="px-1 text-sm font-medium">Options</legend>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Reports save the value. People see the label.
      </p>
      {/* A fixed id keeps the accessibility attributes the same on the server and the client. */}
      <DndContext
        id="custom-field-options"
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={options.fields} strategy={verticalListSortingStrategy}>
          <ul className="space-y-2">
            {options.fields.map((option, index) => (
              <OptionRow
                key={option.id}
                id={option.id}
                index={index}
                onRemove={() => options.remove(index)}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      <Button
        variant="secondary"
        size="sm"
        icon={Plus}
        onClick={() => options.append({ value: '', label: '' })}
      >
        Add Option
      </Button>
    </fieldset>
  )
}
