'use client'

import { type ReactElement, useId, useState } from 'react'
import { needsSearch } from './combobox/option-helpers'
import { PickerClearButton, type PickerFieldProps, PickerTrigger } from './combobox/PickerField'
import { PickerPanel } from './combobox/PickerPanel'
import { PickerSurface } from './combobox/PickerSurface'
import { type OptionSource, type SelectOption } from './combobox/types'
import { usePickerState } from './combobox/usePickerState'

interface Props<TOption extends SelectOption> extends PickerFieldProps {
  value: string | null | undefined
  /** The option is null when the value was cleared or typed. */
  onChange: (value: string | null, option: TOption | null) => void
  options: OptionSource<TOption>
  /** The current choice, for a server list that was not loaded yet. */
  selectedOption?: SelectOption | null
  searchPlaceholder?: string
  emptyMessage?: ReactElement
  /** Also accepts text that is not in the list. */
  allowText?: boolean
}

export function Autocomplete<TOption extends SelectOption>({ ref, ...props }: Props<TOption>) {
  const generatedId = useId()
  const id = props.id ?? generatedId
  const [lastPicked, setLastPicked] = useState<SelectOption | null>(null)
  const name = props.label ?? props['aria-label'] ?? props.placeholder ?? 'Select an option'
  const knownOption = findKnownOption()
  const typedText = props.allowText && props.value && !knownOption ? props.value : null
  const selected = typedText ? { id: typedText, name: typedText } : knownOption
  const picker = usePickerState({ defaultSearch: typedText ?? undefined, onClose: props.onBlur })

  function findKnownOption(): SelectOption | null {
    if (!props.value) return null
    const known = Array.isArray(props.options)
      ? props.options
      : [props.selectedOption, lastPicked, ...(props.options.fixedOptions ?? [])]
    return known.find((candidate) => candidate?.id === props.value) ?? null
  }

  function handlePick(option: SelectOption, source: TOption | null) {
    picker.close()
    if (option.id === props.value) return
    setLastPicked(option)
    props.onChange(option.id, source)
  }

  function handleUseText(text: string) {
    picker.close()
    if (text !== props.value) props.onChange(text, null)
  }

  const canClear = Boolean(props.value) && !props.disabled

  return (
    <div className={props.className}>
      {props.label && (
        <label
          htmlFor={id}
          className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300"
        >
          {props.label}
        </label>
      )}
      <div className="relative">
        <PickerSurface
          open={picker.isOpen}
          onOpenChange={picker.onOpenChange}
          title={name}
          searchFirst={picker.isOpenedByKeyboard || needsSearch(props.options)}
          trigger={
            <PickerTrigger
              ref={ref}
              id={id}
              text={selected?.name ?? null}
              placeholder={props.placeholder ?? 'Select an option'}
              leftIcon={props.leftIcon}
              canClear={canClear}
              disabled={props.disabled}
              onBlur={picker.isOpen ? undefined : props.onBlur}
              onOpenWithKey={picker.openWithKey}
              aria-label={props['aria-label']}
              aria-required={props['aria-required']}
              aria-invalid={props['aria-invalid']}
              aria-describedby={props['aria-describedby']}
            />
          }
        >
          <PickerPanel
            source={props.options}
            label={name}
            searchPlaceholder={props.searchPlaceholder ?? 'Search...'}
            initialSearch={picker.initialSearch}
            selectedIds={new Set(props.value ? [props.value] : [])}
            knownOptions={new Map(knownOption ? [[knownOption.id, knownOption]] : [])}
            onPick={handlePick}
            onUseText={props.allowText ? handleUseText : undefined}
            emptyMessage={props.emptyMessage}
          />
        </PickerSurface>
        {canClear && (
          <PickerClearButton
            fieldId={id}
            label={`Clear ${name}`}
            onClick={() => props.onChange(null, null)}
          />
        )}
      </div>
    </div>
  )
}
