'use client'

import { X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { mergeOptions, needsSearch } from './combobox/option-helpers'
import { PickerClearButton } from './combobox/PickerClearButton'
import { type PickerFieldProps, PickerTrigger } from './combobox/PickerField'
import { PickerPanel } from './combobox/PickerPanel'
import { PickerSurface } from './combobox/PickerSurface'
import { type OptionSource, type SelectOption } from './combobox/types'
import { usePickerState } from './combobox/usePickerState'

interface Props<TOption extends SelectOption> extends Omit<PickerFieldProps, 'aria-label'> {
  label: string
  value: string[]
  onChange: (values: string[], selectedOptions: SelectOption[]) => void
  options: OptionSource<TOption>
  /** The current choices, for a server list that was not loaded yet. */
  selectedOptions?: SelectOption[]
  maxDisplayed?: number
  /** Names what is searched, such as "Search emulators". */
  searchPlaceholder: string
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
      <label htmlFor={id} className="mb-2 block font-medium">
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
            searchPlaceholder={props.searchPlaceholder}
            initialSearch={picker.initialSearch}
            selectedIds={selectedIds}
            knownOptions={knownOptions}
            onPick={handlePick}
            footer={
              <div className="flex shrink-0 gap-2 border-t border-line p-2">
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
                  {`Clear all (${props.value.length})`}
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
              className="inline-flex items-center rounded-full bg-accent-soft pl-3 text-sm font-semibold text-accent"
            >
              <span className="max-w-40 truncate">{option.badgeName ?? option.name}</span>
              <button
                type="button"
                aria-label={`Remove ${option.name}`}
                disabled={props.disabled}
                onClick={() => handlePick(option)}
                className="flex size-7 items-center justify-center rounded-full hover:bg-accent/10 disabled:pointer-events-none disabled:opacity-50 pointer-coarse:size-11"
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
