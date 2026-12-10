import { parseCustomFieldOptions } from '@/utils/custom-fields'
import { CustomFieldType, Prisma } from '@orm'
import { type CustomFieldRecord } from './persistence/definition.prisma'
import { parseStoredDefault } from '../../shared/custom-field-attributes.schemas'
import { type CustomFieldInput, type CustomFieldOutput } from '../shared/definition.schemas'

export function toCustomField(field: CustomFieldRecord): CustomFieldOutput {
  return {
    ...field,
    options: parseCustomFieldOptions(field) ?? [],
    defaultValue: parseStoredDefault(field.type, field.defaultValue),
  }
}

export function toCustomFieldData(field: CustomFieldInput) {
  return {
    name: field.name,
    label: field.label,
    type: field.type,
    options: field.type === CustomFieldType.SELECT ? field.options : Prisma.DbNull,
    defaultValue: field.defaultValue ?? Prisma.DbNull,
    placeholder: field.placeholder,
    rangeMin: field.rangeMin,
    rangeMax: field.rangeMax,
    rangeUnit: field.rangeUnit,
    rangeDecimals: field.rangeDecimals,
    isRequired: field.isRequired,
    categoryId: field.categoryId,
  } satisfies Prisma.CustomFieldDefinitionUncheckedUpdateInput
}
