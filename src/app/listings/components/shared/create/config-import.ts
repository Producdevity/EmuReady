import {
  getAnswerName,
  type ReportError,
} from '@/app/listings/components/shared/form/report-errors'
import { DRIVER_VERSION_FIELD_NAME } from '@/constants/customFields'
import { importEmulatorConfig } from '@/shared/emulator-config'
import { type EmulatorConfigType } from '@/shared/emulator-config/formats'
import { type CustomFieldDefinitionWithOptions } from '@/utils/custom-field-validation'
import { isCustomFieldValueEmpty } from '@/utils/custom-fields'
import { type CustomFieldAnswers } from './report-create.types'

interface MissingSetting extends Pick<ReportError, 'name'> {
  label: string
}

export interface ImportSummary {
  source: string
  filled: number
  missing: MissingSetting[]
  warnings: string[]
}

export interface ImportedSettings {
  answers: CustomFieldAnswers
  warnings: string[]
}

interface ConfigInput {
  type: EmulatorConfigType
  text: string
  fields: readonly CustomFieldDefinitionWithOptions[]
  getListedDriverValue: (value: string) => Promise<string>
}

export async function readConfig(config: ConfigInput): Promise<ImportedSettings> {
  const { values, warnings } = importEmulatorConfig(config.type, config.text, config.fields)
  const driverFieldId = config.fields.find((field) => field.name === DRIVER_VERSION_FIELD_NAME)?.id
  const answers = await Promise.all(
    values.map(async ({ id, value }) => ({
      customFieldDefinitionId: id,
      value:
        id === driverFieldId && typeof value === 'string'
          ? await config.getListedDriverValue(value)
          : value,
    })),
  )
  return { answers, warnings }
}

export function summarizeImport(
  source: string,
  imported: ImportedSettings,
  fields: readonly CustomFieldDefinitionWithOptions[],
  answers: CustomFieldAnswers,
): ImportSummary {
  const fieldsById = new Map(fields.map((field) => [field.id, field]))
  return {
    source,
    filled: imported.answers.length,
    missing: answers.flatMap((answer, index) => {
      const field = fieldsById.get(answer.customFieldDefinitionId)
      return field?.isRequired && isCustomFieldValueEmpty(answer.value)
        ? [{ name: getAnswerName(index), label: field.label }]
        : []
    }),
    warnings: imported.warnings,
  }
}
