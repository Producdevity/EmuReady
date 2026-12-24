'use client'

import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Trash2 } from 'lucide-react'
import { useFormContext, useFormState } from 'react-hook-form'
import { Input, Button } from '@/components/ui'
import { cn } from '@/lib/utils'
import { type FieldFormValues } from './field-form'

interface Props {
  id: string
  index: number
  onRemove: () => void
}

export function OptionRow(props: Props) {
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
          <GripVertical className="size-5" />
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
