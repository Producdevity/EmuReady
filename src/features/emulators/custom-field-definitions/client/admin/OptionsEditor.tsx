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
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Plus, Trash2 } from 'lucide-react'
import { useFieldArray, useFormContext, useFormState } from 'react-hook-form'
import { Button, Input } from '@/components/ui'
import { cn } from '@/lib/utils'
import { type FieldFormValues } from './field-form'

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
        variant="outline"
        size="sm"
        icon={Plus}
        onClick={() => options.append({ value: '', label: '' })}
      >
        Add Option
      </Button>
    </fieldset>
  )
}

interface OptionRowProps {
  id: string
  index: number
  onRemove: () => void
}

function OptionRow(props: OptionRowProps) {
  const { control, register } = useFormContext<FieldFormValues>()
  const { errors } = useFormState({ control, name: 'options' })
  const { attributes, isDragging, listeners, setNodeRef, transform, transition } = useSortable({
    id: props.id,
  })
  const error = errors.options?.[props.index]
  const message = error?.value?.message ?? error?.label?.message
  const messageId = `${props.id}-message`
  const position = props.index + 1

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(isDragging && 'opacity-50')}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Move option ${position}`}
          className="flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none active:cursor-grabbing pointer-coarse:size-11 dark:text-gray-400 dark:hover:bg-gray-700"
        >
          <GripVertical className="size-5" aria-hidden="true" />
        </button>
        <Input
          {...register(`options.${props.index}.value`)}
          aria-label={`Option ${position} value`}
          aria-invalid={Boolean(error?.value)}
          aria-describedby={message ? messageId : undefined}
          placeholder="Value"
        />
        <Input
          {...register(`options.${props.index}.label`)}
          aria-label={`Option ${position} label`}
          aria-invalid={Boolean(error?.label)}
          aria-describedby={message ? messageId : undefined}
          placeholder="Label"
        />
        <Button
          variant="ghost"
          size="sm"
          icon={Trash2}
          onClick={props.onRemove}
          aria-label={`Remove option ${position}`}
          className="shrink-0 text-red-600 pointer-coarse:size-11 dark:text-red-400"
        />
      </div>
      {message && (
        <p id={messageId} className="mt-1 text-sm text-red-600 dark:text-red-400">
          {message}
        </p>
      )}
    </li>
  )
}
