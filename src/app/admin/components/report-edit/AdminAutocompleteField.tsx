'use client'

import { type FieldBinding } from '@/app/listings/components/shared/field-binding'
import { Autocomplete } from '@/components/ui'
import { type OptionSource, type SelectOption } from '@/components/ui/form/combobox/types'
import { ERROR_CLASS } from './errorClass'

interface Props {
  label: string
  binding: FieldBinding<string | null | undefined>
  options: OptionSource<SelectOption>
  selectedOption: SelectOption | null
  placeholder: string
  required?: boolean
}

export function AdminAutocompleteField(props: Props) {
  const error = props.binding.fieldState.error?.message
  const errorId = `${props.binding.field.name}-error`
  return (
    <div>
      <Autocomplete
        label={props.label}
        value={props.binding.field.value}
        onChange={(value) => props.binding.field.onChange(value ?? (props.required ? '' : null))}
        onBlur={props.binding.field.onBlur}
        ref={props.binding.field.ref}
        options={props.options}
        selectedOption={props.selectedOption}
        placeholder={props.placeholder}
        searchPlaceholder={props.placeholder}
        aria-required={props.required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      {error && (
        <p id={errorId} className={ERROR_CLASS}>
          {error}
        </p>
      )}
    </div>
  )
}
