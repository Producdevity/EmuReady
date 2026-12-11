import { AppError } from '@/lib/errors'
import {
  type EmulatorConfigType,
  EMULATOR_CONFIG_FORMATS,
  findEmulatorConfigType,
} from '@/shared/emulator-config/formats'
import { exportAzaharConfig } from './azahar/azahar.converter'
import { convertToEdenConfig, serializeEdenConfig } from './eden/eden.converter'
import {
  exportGameNativeConfig,
  type GameNativeConfigTarget,
} from './gamenative/gamenative.converter'
import type { CustomFieldAnswer } from './answers'

interface EmulatorConfigInput {
  listingId: string
  emulatorName: string
  customFieldValues: readonly CustomFieldAnswer[]
  /** Whether a person imports the result as a file or our app starts a game with it. */
  target: GameNativeConfigTarget
  packageName?: string
}

interface EmulatorConfigResult {
  type: EmulatorConfigType
  serialized: string
  filename: string
}

function getEmulatorConfigType(emulatorName: string): EmulatorConfigType {
  const type = findEmulatorConfigType(emulatorName)
  if (type) return type

  const supported = Object.values(EMULATOR_CONFIG_FORMATS).map((format) => format.emulatorName)
  return AppError.badRequest(
    `Config generation not supported for emulator: ${emulatorName}. Supported emulators: ${supported.join(', ')}`,
  )
}

function serializeConfig(type: EmulatorConfigType, input: EmulatorConfigInput): string {
  switch (type) {
    case 'azahar':
      return exportAzaharConfig(input.customFieldValues)
    case 'eden':
      return serializeEdenConfig(convertToEdenConfig(input))
    case 'gamenative':
      return exportGameNativeConfig(input.customFieldValues, input.target)
  }
}

export function generateEmulatorConfig(input: EmulatorConfigInput): EmulatorConfigResult {
  const type = getEmulatorConfigType(input.emulatorName)
  const extension = EMULATOR_CONFIG_FORMATS[type].extension

  return {
    type,
    serialized: serializeConfig(type, input),
    filename: `${input.emulatorName.toLowerCase()}-${input.listingId}.${extension}`,
  }
}
