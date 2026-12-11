import { type CustomFieldDefinitionWithOptions } from '@/utils/custom-field-validation'
import { formatCountLabel } from '@/utils/text'
import { type ConfigValue } from './answers'

export type ImportField = Pick<
  CustomFieldDefinitionWithOptions,
  'id' | 'name' | 'label' | 'parsedOptions'
>

export interface ImportedSetting {
  raw: string
  /** Undefined when the form has no answer for the value in the file. */
  answer: ConfigValue | undefined
}

export interface EmulatorConfigImportResult {
  values: { id: string; value: ConfigValue }[]
  warnings: string[]
}

interface FieldReader {
  isSupported: (fieldName: string) => boolean
  /** Returns undefined when the file does not contain the setting. */
  read: (field: ImportField) => ImportedSetting | undefined
}

function findOfferedAnswer(
  field: ImportField,
  answer: ConfigValue | undefined,
): ConfigValue | undefined {
  if (!field.parsedOptions?.length) return answer
  if (field.parsedOptions.some((option) => option.value === String(answer))) return answer
  return field.parsedOptions.find((option) => option.value.toLowerCase() === 'other')?.value
}

export function importFields(
  fields: readonly ImportField[],
  reader: FieldReader,
): EmulatorConfigImportResult {
  const result: EmulatorConfigImportResult = { values: [], warnings: [] }
  let absentCount = 0

  for (const field of fields) {
    if (!reader.isSupported(field.name)) continue

    const setting = reader.read(field)
    if (!setting) {
      absentCount += 1
      continue
    }

    const answer = findOfferedAnswer(field, setting.answer)
    if (answer === undefined) {
      result.warnings.push(
        `${field.label}: the form has no choice for "${setting.raw}" from this file.`,
      )
      continue
    }
    result.values.push({ id: field.id, value: answer })
  }

  if (absentCount > 0) {
    result.warnings.push(
      `${formatCountLabel('setting', absentCount)} not found in this file. Check the answers we could not fill in.`,
    )
  }

  return result
}
