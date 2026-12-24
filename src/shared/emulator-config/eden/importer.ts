import { DRIVER_VERSION_FIELD_NAME } from '@/constants/customFields'
import {
  type EmulatorConfigImportResult,
  type ImportedSetting,
  importFields,
  type ImportField,
} from '@/shared/emulator-config/import-fields'
import { type IniSections, parseIni } from '@/shared/emulator-config/ini'
import { EDEN_FIELD_MAPPINGS, EDEN_RESOLUTION_FIELDS } from './mapping'
import { findEdenResolutionOption } from './resolution'
import { type EdenConfigSection } from './types'

function readSetting(
  sections: IniSections,
  section: EdenConfigSection,
  key: string,
): string | undefined {
  const entries = sections.get(section)
  if (!entries || entries.get(`${key}\\use_global`) === 'true') return undefined
  return entries.get(key) || undefined
}

function readDriver(sections: IniSections): ImportedSetting | undefined {
  const raw = readSetting(sections, 'GpuDriver', 'driver_path')
  // The form matches the file name with its driver list.
  return raw === undefined ? undefined : { raw, answer: raw.split('/').pop() || undefined }
}

function readResolution(sections: IniSections, field: ImportField): ImportedSetting | undefined {
  const raw = readSetting(sections, 'Renderer', 'resolution_setup')
  if (raw === undefined) return undefined
  return { raw, answer: findEdenResolutionOption(Number(raw), field.parsedOptions) }
}

function readMappedSetting(sections: IniSections, field: ImportField): ImportedSetting | undefined {
  const mapping = EDEN_FIELD_MAPPINGS.get(field.name)
  if (!mapping) return undefined

  const raw =
    (mapping.switchKey && readSetting(sections, mapping.section, mapping.switchKey)) ??
    readSetting(sections, mapping.section, mapping.key)
  return raw === undefined ? undefined : { raw, answer: mapping.fromConfig(raw) }
}

export function importEdenConfig(
  raw: string,
  fields: readonly ImportField[],
): EmulatorConfigImportResult {
  const sections = parseIni(raw)

  return importFields(fields, {
    isSupported: (name) =>
      name === DRIVER_VERSION_FIELD_NAME ||
      EDEN_RESOLUTION_FIELDS.has(name) ||
      EDEN_FIELD_MAPPINGS.has(name),
    read: (field) => {
      if (field.name === DRIVER_VERSION_FIELD_NAME) return readDriver(sections)
      if (EDEN_RESOLUTION_FIELDS.has(field.name)) return readResolution(sections, field)
      return readMappedSetting(sections, field)
    },
  })
}
