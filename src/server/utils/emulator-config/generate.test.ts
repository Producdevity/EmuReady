import { describe, expect, it } from 'vitest'
import { generateEmulatorConfig } from './generate'

const base = { listingId: 'report-1', customFieldValues: [], target: 'file' } as const

describe('generateEmulatorConfig', () => {
  it.each([
    ['Azahar', 'azahar', 'azahar-report-1.ini'],
    ['Eden', 'eden', 'eden-report-1.ini'],
    ['GameNative', 'gamenative', 'gamenative-report-1.json'],
    ['GAMENATIVE', 'gamenative', 'gamenative-report-1.json'],
  ])('builds a config for %s', (emulatorName, type, filename) => {
    expect(generateEmulatorConfig({ ...base, emulatorName })).toMatchObject({ type, filename })
  })

  it('passes the answers, package and target on to the emulator', () => {
    const eden = generateEmulatorConfig({
      ...base,
      emulatorName: 'Eden',
      packageName: 'dev.legacy.eden_emulator',
      customFieldValues: [
        { customFieldDefinition: { name: 'dynamic_driver_version' }, value: 'turnip.zip' },
      ],
    })
    expect(eden.serialized).toContain('/dev.legacy.eden_emulator/files/gpu_drivers/turnip.zip')

    const gameNative = { ...base, emulatorName: 'GameNative' }
    const file = generateEmulatorConfig(gameNative)
    const launch = generateEmulatorConfig({ ...gameNative, target: 'launch' })
    expect(JSON.parse(file.serialized)).toHaveProperty('containerVariant')
    expect(JSON.parse(launch.serialized)).toEqual({})
  })

  it.each(['PPSSPP', 'UnknownEmulator', 'constructor', ''])('refuses "%s"', (emulatorName) => {
    expect(() => generateEmulatorConfig({ ...base, emulatorName })).toThrow(
      expect.objectContaining({
        code: 'BAD_REQUEST',
        message: `Config generation not supported for emulator: ${emulatorName}. Supported emulators: Azahar, Eden, GameNative`,
      }),
    )
  })
})
