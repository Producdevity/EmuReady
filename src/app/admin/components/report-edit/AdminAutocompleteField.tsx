'use client'

import { type FieldBinding } from '@/app/listings/components/shared/field-binding'
import { Autocomplete, Field, getFieldControlProps } from '@/components/ui'
import { type OptionSource, type SelectOption } from '@/components/ui/form/combobox/types'

interface Props {
  label: string
  binding: FieldBinding<string | null | undefined>
  options: OptionSource<SelectOption>
  selectedOption: SelectOption | null
  placeholder: string
  required?: boolean
  hint?: string
}

export function AdminAutocompleteField(props: Props) {
  const { field, fieldState } = props.binding
  const control = {
    id: field.name,
    error: fieldState.error?.message,
    isRequired: props.required,
    hint: props.hint,
  }

  return (
    <Field {...control} label={props.label}>
      <Autocomplete
        {...getFieldControlProps(control)}
        aria-label={props.label}
        value={field.value}
        onChange={(value) => field.onChange(value ?? (props.required ? '' : null))}
        onBlur={field.onBlur}
        ref={field.ref}
        options={props.options}
        selectedOption={props.selectedOption}
        placeholder={props.placeholder}
        searchPlaceholder={props.placeholder}
      />
    </Field>
  )
}
