import { parseFlag } from '@/shared/emulator-config/answers'
import {
  type EmulatorConfigImportResult,
  type ImportedSetting,
  importFields,
  type ImportField,
} from '@/shared/emulator-config/import-fields'
import { parseConfigString } from './config-string'
import { findContainerVariant } from './container'
import { fromGameNativeDriver } from './drivers'
import { GAMENATIVE_FIELD_MAPPINGS } from './mapping'

type GameNativeConfig = Record<string, unknown>
type SettingReader = (config: GameNativeConfig) => ImportedSetting | undefined

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readText(config: GameNativeConfig, key: string): string | undefined {
  const value = config[key]
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
}

function readGraphicsOption(config: GameNativeConfig, key: string): string | undefined {
  return parseConfigString(readText(config, 'graphicsDriverConfig') ?? '').get(key) || undefined
}

function unchanged(raw: string | undefined): ImportedSetting | undefined {
  return raw === undefined ? undefined : { raw, answer: raw }
}

function isGlibc(config: GameNativeConfig): boolean {
  const variant = findContainerVariant(
    readText(config, 'containerVariant'),
    readText(config, 'wineVersion'),
  )
  return variant === 'glibc'
}

/** GameNative has no key for the 64-bit emulator, it follows from the Wine build. */
function read64BitEmulator(config: GameNativeConfig): ImportedSetting | undefined {
  const wineVersion = readText(config, 'wineVersion')
  if (wineVersion?.includes('x86_64')) return { raw: wineVersion, answer: 'box' }
  if (wineVersion?.includes('arm64ec')) return { raw: wineVersion, answer: 'fex' }
  return isGlibc(config) ? { raw: 'glibc', answer: 'box' } : undefined
}

const DERIVED_FIELDS: ReadonlyMap<string, SettingReader> = new Map<string, SettingReader>([
  [
    'dxvk_version',
    (config) =>
      unchanged(
        parseConfigString(readText(config, 'dxwrapperConfig') ?? '').get('version') ||
          readText(config, 'dxvkVersion'),
      ),
  ],
  ['dx_wrapper_config', (config) => unchanged(readText(config, 'dxwrapperConfig'))],
  [
    'dynamic_driver_version',
    (config) => {
      if (isGlibc(config)) return unchanged(readText(config, 'graphicsDriverVersion'))
      const raw = readGraphicsOption(config, 'version')
      return raw === undefined ? undefined : { raw, answer: fromGameNativeDriver(raw) }
    },
  ],
  ['max_device_memory', (config) => unchanged(readGraphicsOption(config, 'maxDeviceMemory'))],
  [
    'use_adrenotools_turnip',
    (config) => {
      if (!readText(config, 'graphicsDriverConfig')) return undefined
      // GameNative turns it on when the option is missing.
      const raw = readGraphicsOption(config, 'adrenotoolsTurnip') ?? '1'
      return { raw, answer: parseFlag(raw) }
    },
  ],
  ['64_bit_emulator', read64BitEmulator],
])

function readMappedSetting(
  config: GameNativeConfig,
  fieldName: string,
): ImportedSetting | undefined {
  // An x86_64 Wine build runs 32-bit programs in Box64 as well, whatever the file says.
  if (fieldName === '32_bit_emulator') {
    const emulator = read64BitEmulator(config)
    if (emulator?.answer === 'box') return emulator
  }

  const mapping = GAMENATIVE_FIELD_MAPPINGS.get(fieldName)
  const raw = mapping && readText(config, mapping.key)
  return raw === undefined ? undefined : { raw, answer: mapping?.fromConfig(raw) }
}

export function importGameNativeConfig(
  raw: string,
  fields: readonly ImportField[],
): EmulatorConfigImportResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { values: [], warnings: ['Failed to parse JSON configuration file.'] }
  }

  if (!isRecord(parsed)) {
    return {
      values: [],
      warnings: ['Configuration file does not contain a valid JSON object.'],
    }
  }

  // Exports of HTML5 games wrap the container settings.
  const config = isRecord(parsed.wine) ? parsed.wine : parsed

  return importFields(fields, {
    isSupported: (name) => DERIVED_FIELDS.has(name) || GAMENATIVE_FIELD_MAPPINGS.has(name),
    read: (field) => {
      const readDerived = DERIVED_FIELDS.get(field.name)
      return readDerived ? readDerived(config) : readMappedSetting(config, field.name)
    },
  })
}
