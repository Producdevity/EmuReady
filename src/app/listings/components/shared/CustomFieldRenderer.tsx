'use client'

import { type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import { DRIVER_VERSION_FIELD_NAME } from '@/constants/customFields'
import DriverVersionField from '@/features/custom-fields/driver/client/components/DriverVersionField'
import { type CustomFieldOptionUI, isCustomFieldValueEmpty } from '@/utils/custom-fields'
import { CustomFieldType } from '@orm'
import { type CustomFieldTypeProps } from './custom-fields/CustomFieldLayout'
import { CustomFieldTypeBoolean } from './custom-fields/CustomFieldTypeBoolean'
import { CustomFieldTypeRange } from './custom-fields/CustomFieldTypeRange'
import { CustomFieldTypeSelect } from './custom-fields/CustomFieldTypeSelect'
import { CustomFieldTypeText } from './custom-fields/CustomFieldTypeText'
import { CustomFieldTypeTextArea } from './custom-fields/CustomFieldTypeTextArea'
import { getCustomFieldTypeIcon } from './utils/getCustomFieldTypeIcon'

export interface CustomFieldDefinitionWithOptions {
  id: string
  name: string
  label: string
  type: CustomFieldType
  isRequired: boolean
  parsedOptions?: CustomFieldOptionUI[]
  placeholder?: string | null
  rangeMin?: number | null
  rangeMax?: number | null
  rangeUnit?: string | null
  rangeDecimals?: number | null
  defaultValue?: string | number | boolean | null
  categoryId?: string | null
  categoryOrder?: number
  displayOrder?: number
  category?: {
    id: string
    name: string
    displayOrder: number
  } | null
}

export type RenderedCustomField = Omit<CustomFieldDefinitionWithOptions, 'defaultValue'>

interface Props<TFieldValues extends FieldValues> {
  fieldDef: RenderedCustomField
  fieldName: FieldPath<TFieldValues>
  control: Control<TFieldValues, unknown, unknown>
  errorMessage?: string
}

export function CustomFieldRenderer<TFieldValues extends FieldValues>(props: Props<TFieldValues>) {
  const fieldProps: CustomFieldTypeProps<TFieldValues> = {
    fieldDef: props.fieldDef,
    fieldName: props.fieldName,
    control: props.control,
    errorMessage: props.errorMessage,
    icon: getCustomFieldTypeIcon(props.fieldDef.type),
    rules: {
      validate: (value: unknown) =>
        !props.fieldDef.isRequired ||
        !isCustomFieldValueEmpty(value) ||
        `${props.fieldDef.label} is required`,
    },
  }

  switch (props.fieldDef.type) {
    case CustomFieldType.TEXT:
      return props.fieldDef.name === DRIVER_VERSION_FIELD_NAME ? (
        <DriverVersionField {...fieldProps} />
      ) : (
        <CustomFieldTypeText {...fieldProps} />
      )
    case CustomFieldType.URL:
      return <CustomFieldTypeText {...fieldProps} />
    case CustomFieldType.TEXTAREA:
      return <CustomFieldTypeTextArea {...fieldProps} />
    case CustomFieldType.BOOLEAN:
      return <CustomFieldTypeBoolean {...fieldProps} />
    case CustomFieldType.SELECT:
      return <CustomFieldTypeSelect {...fieldProps} />
    case CustomFieldType.RANGE:
      return <CustomFieldTypeRange {...fieldProps} />
    default:
      return null
  }
}
