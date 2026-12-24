import { type ReactNode } from 'react'
import {
  type Control,
  type ControllerProps,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form'
import { type CustomFieldDefinitionWithOptions } from '@/app/listings/components/shared/CustomFieldRenderer'

export interface CustomFieldTypeProps<TFieldValues extends FieldValues> {
  fieldDef: CustomFieldDefinitionWithOptions
  fieldName: FieldPath<TFieldValues>
  rules: NonNullable<ControllerProps<TFieldValues, FieldPath<TFieldValues>>['rules']>
  control: Control<TFieldValues, unknown, unknown>
  errorMessage?: string
  icon: ReactNode
}

interface Props extends Pick<
  CustomFieldTypeProps<FieldValues>,
  'fieldDef' | 'fieldName' | 'errorMessage'
> {
  hideLabel?: boolean
  children: ReactNode
}

export function CustomFieldLayout(props: Props) {
  return (
    <div className="mb-4">
      {!props.hideLabel && (
        <label
          htmlFor={props.fieldName}
          className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300"
        >
          {getCustomFieldLabel(props.fieldDef)}
        </label>
      )}
      {props.children}
      {props.errorMessage && (
        <p id={`${props.fieldName}-error`} className="mt-1 text-xs text-red-500">
          {props.errorMessage}
        </p>
      )}
    </div>
  )
}

export function getCustomFieldLabel(
  fieldDef: Pick<CustomFieldDefinitionWithOptions, 'label' | 'isRequired'>,
) {
  return fieldDef.isRequired ? `${fieldDef.label} *` : fieldDef.label
}

export function getCustomFieldControlProps(
  props: Pick<CustomFieldTypeProps<FieldValues>, 'fieldDef' | 'fieldName' | 'errorMessage'>,
) {
  return {
    id: props.fieldName,
    'aria-required': props.fieldDef.isRequired,
    'aria-invalid': props.errorMessage ? true : undefined,
    'aria-describedby': props.errorMessage ? `${props.fieldName}-error` : undefined,
  }
}
