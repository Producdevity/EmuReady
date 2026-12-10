/**
 * Eden Emulator Configuration Converter
 * Converts listing data with custom field values to Eden .ini format
 */

import {
  EDEN_DRIVER_FIELD,
  EDEN_FIELD_MAPPINGS,
  EDEN_RESOLUTION_FIELDS,
} from '@/shared/emulator-config/eden/mapping'
import {
  DEFAULT_RESOLUTION_SETUP,
  EDEN_RESOLUTION_SCALES,
  parseEdenResolutionMultiplier,
  type ResolutionSetup,
} from '@/shared/emulator-config/eden/resolution'
import { DEFAULT_CONFIG, isCommonDriverName, isNoDriverValue } from './eden.defaults'
import type {
  EdenConfig,
  EdenConfigSection,
  EdenSettingValue,
} from '@/shared/emulator-config/eden/types'
import type { Prisma } from '@orm/client'

const DEFAULT_PACKAGE_NAME = 'dev.eden.eden_emulator'

function getEdenAndroidBasePath(packageName = DEFAULT_PACKAGE_NAME) {
  return `/storage/emulated/0/Android/data/${packageName}/files/gpu_drivers`
}

function transformDriverValue(value: unknown, packageName?: string): string | undefined {
  const driverString = String(value).trim()

  const EDEN_ANDROID_BASE_PATH = getEdenAndroidBasePath(packageName)
  if (isNoDriverValue(driverString)) return undefined

  if (driverString.includes('|||')) {
    const parts = driverString.split('|||')
    const displayPart = parts[0]
    const filenamePart = parts[1]

    if (filenamePart && filenamePart.trim() !== '') {
      let filename = filenamePart.trim()
      if (filename.endsWith('.adpkg') && !filename.endsWith('.adpkg.zip')) {
        filename = `${filename}.zip`
      }
      return `${EDEN_ANDROID_BASE_PATH}/${filename}`
    }

    const bracketMatch = displayPart.match(/\]\s*(.+\.adpkg)/i)
    return bracketMatch && bracketMatch[1]
      ? `${EDEN_ANDROID_BASE_PATH}/${bracketMatch[1]}.zip`
      : `${EDEN_ANDROID_BASE_PATH}/${displayPart}.adpkg.zip`
  }

  try {
    const parsed = JSON.parse(driverString)
    if (typeof parsed === 'object' && parsed !== null) {
      if (
        'filename' in parsed &&
        typeof parsed.filename === 'string' &&
        parsed.filename.trim() !== ''
      ) {
        let filename = parsed.filename
        if (filename.endsWith('.adpkg') && !filename.endsWith('.adpkg.zip')) {
          filename = `${filename}.zip`
        }
        return `${EDEN_ANDROID_BASE_PATH}/${filename}`
      }
      if ('display' in parsed && typeof parsed.display === 'string') {
        const displayName = parsed.display || driverString
        const bracketMatch = displayName.match(/\]\s*(.+\.adpkg)/i)
        if (bracketMatch && bracketMatch[1]) {
          return `${EDEN_ANDROID_BASE_PATH}/${bracketMatch[1]}.zip`
        }
        return `${EDEN_ANDROID_BASE_PATH}/${displayName}.adpkg.zip`
      }
    }
  } catch {
    // Non-JSON input is expected for legacy driver values.
  }

  const bracketMatch = driverString.match(/\]\s*(.+\.adpkg)/i)
  if (bracketMatch && bracketMatch[1]) {
    return `${EDEN_ANDROID_BASE_PATH}/${bracketMatch[1]}.zip`
  }

  if (driverString.toLowerCase().endsWith('.adpkg')) {
    const filename = driverString.split('/').pop() || driverString
    return `${EDEN_ANDROID_BASE_PATH}/${filename}.zip`
  }

  if (driverString.startsWith('/') && driverString.includes('gpu_drivers')) {
    return driverString
  }

  if (isCommonDriverName(driverString)) {
    return `${EDEN_ANDROID_BASE_PATH}/${driverString}.adpkg.zip`
  }

  return undefined
}

export interface CustomFieldValue {
  customFieldDefinition: {
    name: string
    label: string
    type: string
    options?: Prisma.JsonValue | null
  }
  value: Prisma.JsonValue
}

export interface EdenConfigInput {
  listingId: string
  packageName?: string
  gameId: string
  customFieldValues: CustomFieldValue[]
}

function toResolutionSetup(value: unknown): ResolutionSetup {
  if (typeof value === 'string') {
    const setup = parseEdenResolutionMultiplier(value)
    if (setup !== null) return setup
  }

  // Old reports also hold Eden's own number. Anything else, such as "1080p", counts as native.
  const setup = typeof value === 'string' && value.trim() === '' ? NaN : Number(value)
  return (
    EDEN_RESOLUTION_SCALES.find((scale) => scale.setup === setup)?.setup ?? DEFAULT_RESOLUTION_SETUP
  )
}

function applySetting(
  config: EdenConfig,
  section: EdenConfigSection,
  key: string,
  value: EdenSettingValue | undefined,
): void {
  if (value === undefined) return
  config[section][key] = { use_global: false, default: false, value }
}

export function convertToEdenConfig(input: EdenConfigInput): EdenConfig {
  const config = structuredClone(DEFAULT_CONFIG)

  for (const { customFieldDefinition, value } of input.customFieldValues) {
    const fieldName = customFieldDefinition.name

    if (fieldName === EDEN_DRIVER_FIELD) {
      const driverPath = transformDriverValue(value, input.packageName)
      applySetting(config, 'GpuDriver', 'driver_path', driverPath)
      continue
    }

    if (EDEN_RESOLUTION_FIELDS.has(fieldName)) {
      applySetting(config, 'Renderer', 'resolution_setup', toResolutionSetup(value))
      continue
    }

    const mapping = EDEN_FIELD_MAPPINGS.get(fieldName)
    if (!mapping) continue

    const setting = mapping.toConfig(value)
    applySetting(config, mapping.section, mapping.key, setting)
    if (mapping.switchKey && setting !== undefined) {
      applySetting(config, mapping.section, mapping.switchKey, setting !== 0)
    }
  }

  return config
}

const SECTION_ORDER: EdenConfigSection[] = [
  'Controls',
  'Core',
  'Cpu',
  'Renderer',
  'Audio',
  'System',
  'Linux',
  'GpuDriver',
]

export function serializeEdenConfig(config: EdenConfig): string {
  return SECTION_ORDER.map((section) => {
    const lines = [`[${section}]`]

    for (const [key, setting] of Object.entries(config[section])) {
      lines.push(`${key}\\use_global=${setting.use_global}`)
      if (setting.default !== undefined) lines.push(`${key}\\default=${setting.default}`)
      if (setting.value !== '') lines.push(`${key}=${String(setting.value).replace(/[\r\n]/g, '')}`)
    }

    return lines.join('\n')
  }).join('\n\n\n')
}
