import { DRIVER_VERSION_FIELD_NAME } from '@/constants/customFields'
import { type ConfigValue, parseFlag } from '@/shared/emulator-config/answers'
import {
  formatConfigString,
  parseConfigString,
} from '@/shared/emulator-config/gamenative/config-string'
import { findContainerVariant } from '@/shared/emulator-config/gamenative/container'
import { toGameNativeDriver } from '@/shared/emulator-config/gamenative/drivers'
import { GAMENATIVE_FIELD_MAPPINGS } from '@/shared/emulator-config/gamenative/mapping'
import { isCustomFieldValueEmpty } from '@/utils/custom-fields'
import type { CustomFieldAnswer } from '@/server/utils/emulator-config/answers'

/** GameNative reads an imported file differently from the settings of a launch request. */
export type GameNativeConfigTarget = 'file' | 'launch'

type Answers = ReadonlyMap<string, unknown>

// GameNative replaces these strings as a whole, so a changed option needs the other defaults too.
// They are the defaults of GameNative v1.4.2.
const DEFAULT_DX_WRAPPER_CONFIG = parseConfigString(
  'version=2.6.1-gplasync,framerate=0,maxDeviceMemory=0,async=1,asyncCache=0,vkd3dVersion=2.14.1,vkd3dLevel=12_1,ddrawrapper=none,csmt=3,gpuName=NVIDIA GeForce GTX 480,videoMemorySize=2048,strict_shader_math=1,OffscreenRenderingMode=fbo,renderer=gl',
)
const DEFAULT_GRAPHICS_DRIVER_CONFIG = parseConfigString(
  'vulkanVersion=1.3,version=System,blacklistedExtensions=,maxDeviceMemory=0,presentMode=mailbox,syncFrame=0,disablePresentWait=0,resourceType=auto,bcnEmulation=auto,bcnEmulationType=compute,bcnEmulationCache=1,gpuName=Device',
)

function readAnswer(answers: Answers, fieldName: string): string {
  const answer = answers.get(fieldName)
  if (typeof answer === 'string') return answer.trim()
  if (typeof answer === 'number' || typeof answer === 'boolean') return String(answer)
  return ''
}

function buildDxWrapperConfig(
  answers: Answers,
  target: GameNativeConfigTarget,
): string | undefined {
  const reported = parseConfigString(readAnswer(answers, 'dx_wrapper_config'))
  const dxvkVersion = readAnswer(answers, 'dxvk_version')
  const hasDxvkVersion = dxvkVersion !== '' && dxvkVersion.toLowerCase() !== 'other'
  if (!reported.get('version')) {
    if (hasDxvkVersion) reported.set('version', dxvkVersion)
    else reported.delete('version')
  }

  const config = formatConfigString(new Map([...DEFAULT_DX_WRAPPER_CONFIG, ...reported]))
  if (target === 'file') return config
  // A launch request puts "version=" in front of this text itself.
  return reported.size > 0 ? config.replace(/^version=/, '') : undefined
}

function buildGraphicsDriverConfig(answers: Answers, usesWrapper: boolean): string | undefined {
  const reported = new Map<string, string>()

  const driver = usesWrapper
    ? toGameNativeDriver(readAnswer(answers, DRIVER_VERSION_FIELD_NAME))
    : undefined
  if (driver) reported.set('version', driver)

  const maxDeviceMemory = readAnswer(answers, 'max_device_memory')
  if (/^\d+$/.test(maxDeviceMemory)) reported.set('maxDeviceMemory', maxDeviceMemory)

  const usesAdrenotoolsTurnip = parseFlag(answers.get('use_adrenotools_turnip'))
  if (usesAdrenotoolsTurnip !== undefined) {
    reported.set('adrenotoolsTurnip', usesAdrenotoolsTurnip ? '1' : '0')
  }

  return reported.size > 0
    ? formatConfigString(new Map([...DEFAULT_GRAPHICS_DRIVER_CONFIG, ...reported]))
    : undefined
}

function getDefaultWineVersion(answers: Answers, containerVariant: string): string {
  if (containerVariant === 'glibc') return 'wine-9.2-x86_64'
  return readAnswer(answers, '64_bit_emulator') === 'box'
    ? 'proton-9.0-x86_64'
    : 'proton-9.0-arm64ec'
}

/** Contains only what the report answers, apart from keys that a file import insists on. */
export function exportGameNativeConfig(
  customFieldValues: readonly CustomFieldAnswer[],
  target: GameNativeConfigTarget,
): string {
  const answers: Answers = new Map(
    customFieldValues
      .filter((answer) => !isCustomFieldValueEmpty(answer.value))
      .map((answer) => [answer.customFieldDefinition.name, answer.value]),
  )

  const config: Record<string, ConfigValue | undefined> = {}
  for (const [fieldName, answer] of answers) {
    const mapping = GAMENATIVE_FIELD_MAPPINGS.get(fieldName)
    if (mapping) config[mapping.key] = mapping.toConfig(answer)
  }

  const containerVariant = findContainerVariant(config.containerVariant, config.wineVersion)
  const isGlibc = containerVariant === 'glibc'

  config.dxwrapperConfig = buildDxWrapperConfig(answers, target)
  config.graphicsDriverConfig = buildGraphicsDriverConfig(answers, !isGlibc)

  if (isGlibc) {
    const driverVersion = readAnswer(answers, DRIVER_VERSION_FIELD_NAME)
    if (/^\d+(\.\d+)+/.test(driverVersion)) config.graphicsDriverVersion = driverVersion
  }
  const isWrapperDriver = String(config.graphicsDriver).startsWith('wrapper')
  // Wrapper drivers run only in bionic containers, the others only in glibc ones.
  if (isWrapperDriver === isGlibc) config.graphicsDriver = undefined

  if (target === 'file') {
    config.dxwrapper ??= 'dxvk'
    config.containerVariant = containerVariant
    config.wineVersion ??= getDefaultWineVersion(answers, containerVariant)
  }

  return JSON.stringify(config, null, 2)
}
