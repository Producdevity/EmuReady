'use client'

import { X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { PickerClearButton, type PickerFieldProps, PickerTrigger } from './combobox/PickerField'
import { PickerPanel } from './combobox/PickerPanel'
import { PickerSurface } from './combobox/PickerSurface'
import { type OptionSource, type SelectOption } from './combobox/types'
import { usePickerState } from './combobox/usePickerState'

const badgeColors = {
  blue: 'bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800',
  orange:
    'bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200 border-orange-200 dark:border-orange-800',
  red: 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800',
}

interface Props<TOption extends SelectOption> extends PickerFieldProps {
  label: string
  value: string[]
  onChange: (values: string[], selectedOptions: SelectOption[]) => void
  options: OptionSource<TOption>
  /** The current choices, for a server list that was not loaded yet. */
  selectedOptions?: SelectOption[]
  color?: keyof typeof badgeColors
  maxDisplayed?: number
}

export function MultiSelect<TOption extends SelectOption>({ ref, ...props }: Props<TOption>) {
  const generatedId = useId()
  const id = props.id ?? generatedId
  const doneRef = useRef<HTMLButtonElement>(null)
  const [picked, setPicked] = useState<SelectOption[]>([])
  const picker = usePickerState({ onClose: props.onBlur })

  const knownOptions = new Map(
    [
      ...picked,
      ...(props.selectedOptions ?? []),
      ...(Array.isArray(props.options) ? props.options : []),
    ].map((option) => [option.id, option]),
  )
  const selected = props.value.flatMap((value) => knownOptions.get(value) ?? [])
  const selectedIds = new Set(props.value)

  function handlePick(option: SelectOption) {
    if (selectedIds.has(option.id)) return remove(option.id)
    setPicked((current) => [...current.filter((item) => item.id !== option.id), option])
    props.onChange([...props.value, option.id], [...selected, option])
  }

  function remove(optionId: string) {
    props.onChange(
      props.value.filter((value) => value !== optionId),
      selected.filter((option) => option.id !== optionId),
    )
  }

  function clearAll() {
    props.onChange([], [])
  }

  const canClear = props.value.length > 0 && !props.disabled

  return (
    <div className={props.className}>
      <label htmlFor={id} className="mb-1 block font-medium text-gray-700 dark:text-gray-300">
        {props.label}
      </label>

      <div className="relative">
        <PickerSurface
          open={picker.isOpen}
          onOpenChange={picker.onOpenChange}
          title={props.label}
          searchFirst={!Array.isArray(props.options) && Boolean(props.options.minSearchLength)}
          trigger={
            <PickerTrigger
              ref={ref}
              id={id}
              text={describeSelection(selected, props.maxDisplayed ?? 2)}
              placeholder={props.placeholder ?? `Select ${props.label}`}
              leftIcon={props.leftIcon}
              canClear={canClear}
              disabled={props.disabled}
              onOpen={picker.openWith}
              aria-required={props['aria-required']}
              aria-invalid={props['aria-invalid']}
              aria-describedby={props['aria-describedby']}
            />
          }
        >
          <PickerPanel
            multiple
            source={props.options}
            label={props.label}
            searchPlaceholder={`Search ${props.label}...`}
            initialSearch={picker.initialSearch}
            selectedOptions={selected}
            selectedIds={selectedIds}
            onPick={handlePick}
            footer={
              <div className="flex shrink-0 gap-2 border-t border-gray-200 p-2 dark:border-gray-700">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="flex-1 pointer-coarse:min-h-11"
                  disabled={!canClear}
                  onClick={() => {
                    clearAll()
                    doneRef.current?.focus()
                  }}
                >
                  Clear all ({props.value.length})
                </Button>
                <Button
                  ref={doneRef}
                  type="button"
                  size="sm"
                  className="flex-1 pointer-coarse:min-h-11"
                  onClick={picker.close}
                >
                  Done
                </Button>
              </div>
            }
          />
        </PickerSurface>
        {canClear && (
          <PickerClearButton fieldId={id} label={`Clear ${props.label}`} onClick={clearAll} />
        )}
      </div>

      {selected.length > 0 && (
        <ul aria-label={`Selected ${props.label}`} className="mt-3 flex flex-wrap gap-2">
          {selected.map((option) => (
            <li
              key={option.id}
              title={option.name}
              className={cn(
                'inline-flex items-center rounded-full border pl-2.5 text-xs font-medium',
                badgeColors[props.color ?? 'blue'],
              )}
            >
              <span className="max-w-40 truncate">{option.badgeName ?? option.name}</span>
              <button
                type="button"
                aria-label={`Remove ${option.name}`}
                onClick={() => handlePick(option)}
                className="flex size-7 items-center justify-center rounded-full hover:bg-black/10 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none pointer-coarse:size-11 dark:hover:bg-white/10"
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function describeSelection(selected: SelectOption[], maxDisplayed: number): string | null {
  if (selected.length === 0) return null
  const names = selected
    .slice(0, maxDisplayed)
    .map((option) => option.name)
    .join(', ')
  const hidden = selected.length - maxDisplayed
  return hidden > 0 ? `${names} (+${hidden} more)` : names
}
