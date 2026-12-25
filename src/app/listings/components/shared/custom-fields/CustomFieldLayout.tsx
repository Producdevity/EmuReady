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
import { formatDefaultValue } from '@/utils/format-custom-field-value'

export interface CustomFieldTypeProps<TFieldValues extends FieldValues> {
  fieldDef: RenderedCustomField
  fieldName: FieldPath<TFieldValues>
  rules: NonNullable<ControllerProps<TFieldValues, FieldPath<TFieldValues>>['rules']>
  control: Control<TFieldValues, unknown, unknown>
  errorMessage?: string
  /** Shows the setting as a row with its default value. */
  isRow?: boolean
}

interface Props extends Pick<
  CustomFieldTypeProps<FieldValues>,
  'fieldDef' | 'fieldName' | 'errorMessage' | 'isRow'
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
      hint={getFieldHint(props)}
      isRow={props.isRow}
      error={props.errorMessage}
      isGroup={props.isGroup}
    >
      {props.children}
    </Field>
  )
}

export function getCustomFieldControlProps(
  props: Pick<
    CustomFieldTypeProps<FieldValues>,
    'fieldDef' | 'fieldName' | 'errorMessage' | 'isRow'
  > & { hint?: string },
) {
  return getFieldControlProps({
    id: props.fieldName,
    hint: getFieldHint(props),
    error: props.errorMessage,
    isRequired: props.fieldDef.isRequired,
  })
}

function getFieldHint(
  props: Pick<CustomFieldTypeProps<FieldValues>, 'fieldDef' | 'isRow'> & { hint?: string },
): string | undefined {
  const { fieldDef } = props
  const defaultValue = props.isRow
    ? formatDefaultValue({ ...fieldDef, options: fieldDef.parsedOptions })
    : null
  return (
    [defaultValue === null ? null : `Default: ${defaultValue}`, props.hint]
      .filter(Boolean)
      .join(', ') || undefined
  )
}
