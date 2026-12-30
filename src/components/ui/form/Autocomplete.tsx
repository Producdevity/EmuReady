'use client'

import { type ReactElement, useId, useState } from 'react'
import { needsSearch } from './combobox/option-helpers'
import { PickerClearButton } from './combobox/PickerClearButton'
import { type PickerFieldProps, PickerTrigger } from './combobox/PickerField'
import { PickerPanel } from './combobox/PickerPanel'
import { PickerPicture } from './combobox/PickerPicture'
import { PickerSurface } from './combobox/PickerSurface'
import { type OptionSource, type SelectOption } from './combobox/types'
import { usePickerState } from './combobox/usePickerState'
import { usePreloadOptions } from './combobox/usePreloadOptions'

interface Props<TOption extends SelectOption> extends PickerFieldProps {
  value: string | null | undefined
  /** The option is null when the value was cleared or typed. */
  onChange: (value: string | null, option: TOption | null) => void
  options: OptionSource<TOption>
  selectedOption?: SelectOption | null
  searchPlaceholder: string
  emptyMessage?: ReactElement
  allowText?: boolean
  triggerClassName?: string
}

export function Autocomplete<TOption extends SelectOption>(props: Props<TOption>) {
  const generatedId = useId()
  const id = props.id ?? generatedId
  const [lastPicked, setLastPicked] = useState<SelectOption | null>(null)
  const name = props.label ?? props['aria-label'] ?? props.placeholder ?? 'Select an option'
  const knownOption = findKnownOption()
  const typedText = props.allowText && props.value && !knownOption ? props.value : null
  const selected: SelectOption | null = typedText ? { id: typedText, name: typedText } : knownOption
  const preloadProps = usePreloadOptions(props.options)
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

  const canClear = Boolean(props.value) && !props.disabled && !props['aria-required']

  return (
    <div className={props.className}>
      {props.label && (
        <label htmlFor={id} className="mb-2 block font-medium">
          {props.label}
        </label>
      )}
      <div className="relative h-full">
        <PickerSurface
          open={picker.isOpen}
          onOpenChange={picker.onOpenChange}
          title={name}
          isFullHeight={!Array.isArray(props.options)}
          searchFirst={picker.isOpenedByKeyboard || needsSearch(props.options)}
          trigger={
            <PickerTrigger
              ref={props.ref}
              id={id}
              text={selected?.name ?? null}
              placeholder={props.placeholder ?? 'Select an option'}
              leftIcon={
                selected?.picture ? (
                  <PickerPicture name={selected.name} picture={selected.picture} />
                ) : (
                  props.leftIcon
                )
              }
              canClear={canClear}
              className={props.triggerClassName}
              disabled={props.disabled}
              onBlur={picker.isOpen ? undefined : props.onBlur}
              {...picker.triggerProps}
              {...preloadProps}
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
            searchPlaceholder={props.searchPlaceholder}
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
