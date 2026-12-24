'use client'

import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Trash2 } from 'lucide-react'
import { Input, Button } from '@/components/ui'
import { type FilterValue } from '@/schemas/common'

interface Props {
  option: FilterValue
  fieldIndex: number
  optionIndex: number
  errors: { [key: string]: string }
  onUpdate: (
    fieldIndex: number,
    optionIndex: number,
    updates: Partial<{ value: string; label: string }>,
  ) => void
  onRemove: (fieldIndex: number, optionIndex: number) => void
}

export function SortableTemplateOptionItem(props: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `field-${props.fieldIndex}-option-${props.optionIndex}`,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  return (
    <div ref={setNodeRef} style={style} className="flex gap-2">
      <button
        type="button"
        className="flex items-center justify-center w-8 cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-5 w-5" />
      </button>
      <div className="flex-1">
        <Input
          type="text"
          value={props.option.value}
          onChange={(ev) => {
            if (!props.option.label) {
              props.onUpdate(props.fieldIndex, props.optionIndex, {
                label: ev.target.value,
              })
            }
            props.onUpdate(props.fieldIndex, props.optionIndex, {
              value: ev.target.value,
            })
          }}
          aria-label="Option value"
          placeholder="Value"
          maxLength={50}
          aria-invalid={
            !!props.errors[`field-${props.fieldIndex}-option-${props.optionIndex}-value`]
          }
          aria-describedby={
            props.errors[`field-${props.fieldIndex}-option-${props.optionIndex}-value`]
              ? `field-${props.fieldIndex}-option-${props.optionIndex}-value-error`
              : undefined
          }
        />
        {props.errors[`field-${props.fieldIndex}-option-${props.optionIndex}-value`] && (
          <p
            id={`field-${props.fieldIndex}-option-${props.optionIndex}-value-error`}
            className="text-red-500 text-xs mt-1"
          >
            {props.errors[`field-${props.fieldIndex}-option-${props.optionIndex}-value`]}
          </p>
        )}
      </div>
      <div className="flex-1">
        <Input
          type="text"
          value={props.option.label}
          onChange={(ev) => {
            if (!props.option.value) {
              props.onUpdate(props.fieldIndex, props.optionIndex, {
                value: ev.target.value,
              })
            }
            props.onUpdate(props.fieldIndex, props.optionIndex, {
              label: ev.target.value,
            })
          }}
          aria-label="Option label"
          placeholder="Label"
          maxLength={100}
          aria-invalid={
            !!props.errors[`field-${props.fieldIndex}-option-${props.optionIndex}-label`]
          }
          aria-describedby={
            props.errors[`field-${props.fieldIndex}-option-${props.optionIndex}-label`]
              ? `field-${props.fieldIndex}-option-${props.optionIndex}-label-error`
              : undefined
          }
        />
        {props.errors[`field-${props.fieldIndex}-option-${props.optionIndex}-label`] && (
          <p
            id={`field-${props.fieldIndex}-option-${props.optionIndex}-label-error`}
            className="text-red-500 text-xs mt-1"
          >
            {props.errors[`field-${props.fieldIndex}-option-${props.optionIndex}-label`]}
          </p>
        )}
      </div>
      <Button
        type="button"
        variant="destructive"
        size="sm"
        aria-label="Remove option"
        onClick={() => props.onRemove(props.fieldIndex, props.optionIndex)}
      >
        <Trash2 className="h-3 w-3" />
      </Button>
    </div>
  )
}
