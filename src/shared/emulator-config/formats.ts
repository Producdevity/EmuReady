export const EMULATOR_CONFIG_FORMATS = {
  azahar: {
    emulatorName: 'Azahar',
    extension: 'ini',
    mimeType: 'text/plain',
  },
  eden: {
    emulatorName: 'Eden',
    extension: 'ini',
    mimeType: 'text/plain',
  },
  gamenative: {
    emulatorName: 'GameNative',
    extension: 'json',
    mimeType: 'application/json',
  },
} as const

export type EmulatorConfigType = keyof typeof EMULATOR_CONFIG_FORMATS

function isEmulatorConfigType(value: string): value is EmulatorConfigType {
  return Object.hasOwn(EMULATOR_CONFIG_FORMATS, value)
}

/** Returns null for emulators without a supported settings file. */
export function findEmulatorConfigType(emulatorName: string): EmulatorConfigType | null {
  const type = emulatorName.trim().toLowerCase()
  return isEmulatorConfigType(type) ? type : null
}
