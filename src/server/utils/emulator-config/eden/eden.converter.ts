import { DRIVER_VERSION_FIELD_NAME } from '@/constants/customFields'
import { findDriverFile } from '@/features/custom-fields/driver/shared/driver-version'
import { EDEN_FIELD_MAPPINGS, EDEN_RESOLUTION_FIELDS } from '@/shared/emulator-config/eden/mapping'
import {
  DEFAULT_RESOLUTION_SETUP,
  EDEN_RESOLUTION_SCALES,
  parseEdenResolutionMultiplier,
  type ResolutionSetup,
} from '@/shared/emulator-config/eden/resolution'
import { isCustomFieldValueEmpty } from '@/utils/custom-fields'
import { DEFAULT_CONFIG } from './eden.defaults'
import type { CustomFieldAnswer } from '@/server/utils/emulator-config/answers'
import type {
  EdenConfig,
  EdenConfigSection,
  EdenSettingValue,
} from '@/shared/emulator-config/eden/types'

const DEFAULT_PACKAGE_NAME = 'dev.eden.eden_emulator'

export interface EdenConfigInput {
  packageName?: string
  customFieldValues: readonly CustomFieldAnswer[]
}

/** Returns undefined for labels without a file, so Eden keeps using the person's own driver. */
function toDriverPath(answer: unknown, packageName = DEFAULT_PACKAGE_NAME): string | undefined {
  const file = findDriverFile(String(answer))
  if (!file) return undefined
  const archive = /\.adpkg$/i.test(file) ? `${file}.zip` : file
  return `/storage/emulated/0/Android/data/${packageName}/files/gpu_drivers/${archive}`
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
    if (isCustomFieldValueEmpty(value)) continue

    const fieldName = customFieldDefinition.name

    if (fieldName === DRIVER_VERSION_FIELD_NAME) {
      const driverPath = toDriverPath(value, input.packageName)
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
