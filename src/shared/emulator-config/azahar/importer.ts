import { type EmulatorConfigImportResult, importFields, type ImportField } from '../import-fields'
import { parseIni } from '../ini'
import { AZAHAR_FIELD_MAPPINGS } from './mapping'

export function importAzaharConfig(
  raw: string,
  fields: readonly ImportField[],
): EmulatorConfigImportResult {
  const sections = parseIni(raw)

  return importFields(fields, {
    isSupported: (name) => AZAHAR_FIELD_MAPPINGS.has(name),
    read: (field) => {
      const mapping = AZAHAR_FIELD_MAPPINGS.get(field.name)
      const value = mapping && sections.get(mapping.section)?.get(mapping.key)
      return value ? { raw: value, answer: mapping.fromConfig(value) } : undefined
    },
  })
}
