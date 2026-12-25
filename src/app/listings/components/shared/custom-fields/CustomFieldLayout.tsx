import { type ReactNode } from 'react'
import {
  type Control,
  type ControllerProps,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form'
import { type RenderedCustomField } from '@/app/listings/components/shared/CustomFieldRenderer'
import { Field, getFieldControlProps } from '@/components/ui'
import { needsAnswer } from '@/utils/custom-fields'

export interface CustomFieldTypeProps<TFieldValues extends FieldValues> {
  fieldDef: RenderedCustomField
  fieldName: FieldPath<TFieldValues>
  rules: NonNullable<ControllerProps<TFieldValues, FieldPath<TFieldValues>>['rules']>
  control: Control<TFieldValues, unknown, unknown>
  errorMessage?: string
}

interface Props extends Pick<
  CustomFieldTypeProps<FieldValues>,
  'fieldDef' | 'fieldName' | 'errorMessage'
> {
  hint?: string
  isGroup?: boolean
  children: ReactNode
}

export function CustomFieldLayout(props: Props) {
  return (
    <Field
      id={props.fieldName}
      label={props.fieldDef.label}
      note={needsAnswer(props.fieldDef) ? 'required' : undefined}
      hint={props.hint}
      error={props.errorMessage}
      isGroup={props.isGroup}
    >
      {props.children}
    </Field>
  )
}

export function getCustomFieldControlProps(
  props: Pick<CustomFieldTypeProps<FieldValues>, 'fieldDef' | 'fieldName' | 'errorMessage'> & {
    hint?: string
  },
) {
  return getFieldControlProps({
    id: props.fieldName,
    hint: props.hint,
    error: props.errorMessage,
    isRequired: props.fieldDef.isRequired,
  })
}
