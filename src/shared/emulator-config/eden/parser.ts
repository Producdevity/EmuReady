import { formatCountLabel } from '@/utils/text'
import { EDEN_DRIVER_FIELD, EDEN_FIELD_MAPPINGS, EDEN_RESOLUTION_FIELDS } from './mapping'
import { findEdenResolutionOption } from './resolution'
import type { EdenConfigSection } from './types'
import type { CustomFieldImportDefinition, EmulatorConfigImportResult } from '../types'

type EdenIniSections = Map<string, Map<string, string>>

interface ImportedSetting {
  raw: string
  /** Undefined when the form has no answer for the value in the file. */
  answer: string | number | boolean | undefined
}

function parseIni(raw: string): EdenIniSections {
  const sections: EdenIniSections = new Map()
  let current = new Map<string, string>()

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (trimmed === '' || trimmed.startsWith(';') || trimmed.startsWith('#')) continue

    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      const name = trimmed.slice(1, -1).trim()
      current = sections.get(name) ?? new Map()
      sections.set(name, current)
      continue
    }

    const equalsIndex = trimmed.indexOf('=')
    if (equalsIndex === -1) continue
    current.set(trimmed.slice(0, equalsIndex).trim(), trimmed.slice(equalsIndex + 1).trim())
  }

  return sections
}

function readSetting(
  sections: EdenIniSections,
  section: EdenConfigSection,
  key: string,
): string | undefined {
  const entries = sections.get(section)
  if (!entries || entries.get(`${key}\\use_global`) === 'true') return undefined
  return entries.get(key) || undefined
}

function readDriver(sections: EdenIniSections): ImportedSetting | undefined {
  const raw = readSetting(sections, 'GpuDriver', 'driver_path')
  // The form matches the file name with its driver list.
  return raw === undefined ? undefined : { raw, answer: raw.split('/').pop() || undefined }
}

function readResolution(
  sections: EdenIniSections,
  field: CustomFieldImportDefinition,
): ImportedSetting | undefined {
  const raw = readSetting(sections, 'Renderer', 'resolution_setup')
  if (raw === undefined) return undefined
  return { raw, answer: findEdenResolutionOption(Number(raw), field.options) }
}

function readMappedSetting(
  sections: EdenIniSections,
  field: CustomFieldImportDefinition,
): ImportedSetting | undefined {
  const mapping = EDEN_FIELD_MAPPINGS.get(field.name)
  if (!mapping) return undefined

  const raw =
    (mapping.switchKey && readSetting(sections, mapping.section, mapping.switchKey)) ??
    readSetting(sections, mapping.section, mapping.key)
  if (raw === undefined) return undefined

  const answer = mapping.fromConfig(raw)
  const isOffered =
    !field.options?.length || field.options.some((option) => option.value === String(answer))
  return { raw, answer: isOffered ? answer : undefined }
}

function isEdenSetting(field: CustomFieldImportDefinition): boolean {
  return (
    field.name === EDEN_DRIVER_FIELD ||
    EDEN_RESOLUTION_FIELDS.has(field.name) ||
    EDEN_FIELD_MAPPINGS.has(field.name)
  )
}

function readField(
  sections: EdenIniSections,
  field: CustomFieldImportDefinition,
): ImportedSetting | undefined {
  if (field.name === EDEN_DRIVER_FIELD) return readDriver(sections)
  if (EDEN_RESOLUTION_FIELDS.has(field.name)) return readResolution(sections, field)
  return readMappedSetting(sections, field)
}

export function parseEdenConfigFromIni(
  raw: string,
  customFields: CustomFieldImportDefinition[],
): EmulatorConfigImportResult {
  const sections = parseIni(raw)
  const values: { id: string; value: unknown }[] = []
  const missing: string[] = []
  const warnings: string[] = []
  let absentCount = 0

  for (const field of customFields) {
    const setting = readField(sections, field)
    if (setting?.answer !== undefined) {
      values.push({ id: field.id, value: setting.answer })
      continue
    }

    if (setting) {
      warnings.push(`${field.label}: the form has no choice for "${setting.raw}" from this file.`)
    } else if (isEdenSetting(field)) {
      absentCount += 1
    }

    if (field.defaultValue !== undefined && field.defaultValue !== null) {
      values.push({ id: field.id, value: field.defaultValue })
    } else if (field.isRequired) {
      missing.push(field.label)
    }
  }

  if (absentCount > 0) {
    warnings.push(
      `${formatCountLabel('setting', absentCount)} not found in this file. Check the answers we could not fill in.`,
    )
  }

  return { values, missing, warnings }
}
