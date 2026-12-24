'use client'

import { X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { mergeOptions, needsSearch } from './combobox/option-helpers'
import { PickerClearButton } from './combobox/PickerClearButton'
import { type PickerFieldProps, PickerTrigger } from './combobox/PickerField'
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

interface Props<TOption extends SelectOption> extends Omit<PickerFieldProps, 'aria-label'> {
  label: string
  value: string[]
  onChange: (values: string[], selectedOptions: SelectOption[]) => void
  options: OptionSource<TOption>
  /** The current choices, for a server list that was not loaded yet. */
  selectedOptions?: SelectOption[]
  color?: keyof typeof badgeColors
  maxDisplayed?: number
}

export function MultiSelect<TOption extends SelectOption>(props: Props<TOption>) {
  const generatedId = useId()
  const id = props.id ?? generatedId
  const doneRef = useRef<HTMLButtonElement>(null)
  // A server list only names the current choices, and a page only has the latest search.
  const [usedOptions, setUsedOptions] = useState<SelectOption[]>([])
  const picker = usePickerState({ onClose: props.onBlur })

  const knownOptions = new Map(
    [
      ...usedOptions,
      ...(props.selectedOptions ?? []),
      ...(Array.isArray(props.options) ? props.options : []),
    ].map((option) => [option.id, option]),
  )
  const selected = props.value.flatMap((value) => knownOptions.get(value) ?? [])
  const selectedIds = new Set(props.value)

  function handlePick(option: SelectOption) {
    remember([option])
    if (selectedIds.has(option.id)) {
      props.onChange(
        props.value.filter((value) => value !== option.id),
        selected.filter((item) => item.id !== option.id),
      )
    } else {
      props.onChange([...props.value, option.id], [...selected, option])
    }
  }

  function remember(options: SelectOption[]) {
    setUsedOptions((current) => mergeOptions(options, current))
  }

  function clearAll() {
    remember(selected)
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
          searchFirst={picker.isOpenedByKeyboard || needsSearch(props.options)}
          trigger={
            <PickerTrigger
              ref={props.ref}
              id={id}
              text={describeSelection(selected, props.value.length, props.maxDisplayed ?? 2)}
              placeholder={props.placeholder ?? `Select ${props.label}`}
              leftIcon={props.leftIcon}
              canClear={canClear}
              disabled={props.disabled}
              onBlur={picker.isOpen ? undefined : props.onBlur}
              onOpenWithKey={picker.openWithKey}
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
            selectedIds={selectedIds}
            knownOptions={knownOptions}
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
                disabled={props.disabled}
                onClick={() => handlePick(option)}
                className="flex size-7 items-center justify-center rounded-full hover:bg-black/10 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 pointer-coarse:size-11 dark:hover:bg-white/10"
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

/** Choices whose name is not loaded, or could not be, are still counted. */
function describeSelection(selected: SelectOption[], count: number, maxDisplayed: number) {
  if (count === 0) return null
  if (selected.length === 0) return `${count} selected`
  const shown = selected.slice(0, maxDisplayed)
  const names = shown.map((option) => option.name).join(', ')
  const hidden = count - shown.length
  return hidden > 0 ? `${names} (+${hidden} more)` : names
}
