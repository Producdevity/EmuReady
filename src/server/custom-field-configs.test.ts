import { describe, expect, it } from 'vitest'
import { AZAHAR_FIELD_MAPPINGS } from '@/shared/emulator-config/azahar/mapping'
import { CustomFieldType } from '@orm'
import { CUSTOM_FIELD_CONFIGS } from '../../prisma/seeders/custom-fields/emulators'
import { emulators } from '../../prisma/seeders/emulatorsSeeder'

// Configs written by hand from an emulator's source follow conventions the exported ones predate.
const HAND_WRITTEN = ['DroidDeck', 'hakuX', 'XenDroid', 'Xendroid+']

it('lists each emulator once', () => {
  const names = CUSTOM_FIELD_CONFIGS.map((item) => item.emulator)
  expect(names).toEqual([...new Set(names)])
})

describe.each(CUSTOM_FIELD_CONFIGS)('$emulator custom field configuration', (item) => {
  it('belongs to a seeded emulator', () => {
    expect(emulators.map((emulator) => emulator.name)).toContain(item.emulator)
  })
})

describe.each(CUSTOM_FIELD_CONFIGS.filter((item) => HAND_WRITTEN.includes(item.emulator)))(
  '$emulator hand-written configuration',
  (item) => {
    it('asks for the emulator and driver version first', () => {
      expect(item.config.fields.slice(0, 2)).toMatchObject([
        { name: 'emulator_version', isRequired: true },
        { name: 'dynamic_driver_version', isRequired: true },
      ])
    })

    it('gives every required choice a default', () => {
      const choices = item.config.fields.filter(
        (field) =>
          field.isRequired &&
          (field.type === CustomFieldType.SELECT || field.type === CustomFieldType.BOOLEAN),
      )
      expect(choices.filter((field) => field.defaultValue === null)).toEqual([])
    })
  },
)

describe('hakuX custom field configuration', () => {
  const config = CUSTOM_FIELD_CONFIGS.find((item) => item.emulator === 'hakuX')?.config

  it('uses the app defaults of a fresh install', () => {
    const defaults = Object.fromEntries(
      config?.fields.map((field) => [field.name, field.defaultValue]) ?? [],
    )
    expect(defaults).toMatchObject({
      render_scale: '1',
      aspect_ratio: 'auto',
      upscale_filter: 'bilinear',
      async_shaders: true,
      prebuild_shaders: true,
      uncap_fps: false,
      video_480p: true,
      video_720p: false,
      video_av_pack: 'hdtv',
    })
  })
})

describe('DroidDeck custom field configuration', () => {
  const config = CUSTOM_FIELD_CONFIGS.find((item) => item.emulator === 'DroidDeck')?.config

  it('keeps the store choices existing reports use', () => {
    expect(config?.fields.find((field) => field.name === 'store')).toMatchObject({
      type: CustomFieldType.SELECT,
      isRequired: true,
      defaultValue: 'Steam',
      options: ['Steam', 'Epic', 'GOG', 'Amazon Luna', 'Windows', 'Other'].map((value) => ({
        value,
        label: value,
      })),
    })
  })

  it('uses the app defaults of a fresh install', () => {
    const defaults = Object.fromEntries(
      config?.fields.map((field) => [field.name, field.defaultValue]) ?? [],
    )
    expect(defaults).toMatchObject({
      fex_preset: 'PERFORMANCE_TSO',
      wine_sync: 'ntsync',
      droiddeck_upscale_mode: 'off',
      droiddeck_upscale_engine: 'fsr4_1_lite_gpu',
      display_resolution: '720p',
      upscaler: '2',
      steam_client_arch: 'arm64',
      gpu_driver_mode: 'auto',
      frame_gen_engine: 'off',
    })
  })
})

describe('Azahar custom field configuration', () => {
  const fields =
    CUSTOM_FIELD_CONFIGS.find((item) => item.emulator === 'Azahar')?.config.fields ?? []
  const settings = fields.filter((field) => AZAHAR_FIELD_MAPPINGS.has(field.name))

  it('writes every emulator setting to the settings file', () => {
    const reportFields = fields.filter((field) => !AZAHAR_FIELD_MAPPINGS.has(field.name))
    expect(reportFields.map((field) => field.name)).toEqual([
      'emulator_version',
      'dynamic_driver_version',
      'media_url',
      'game_version',
      'average_fps',
      'youtube',
    ])
  })

  it('has a settings file value for every choice', () => {
    const unmapped = settings.flatMap((field) =>
      (field.options ?? [])
        .filter(
          (option) => AZAHAR_FIELD_MAPPINGS.get(field.name)?.toConfig(option.value) === undefined,
        )
        .map((option) => `${field.name}: ${option.value}`),
    )
    expect(unmapped).toEqual([])
  })

  it('uses the Android defaults of Azahar 2127.1', () => {
    expect(
      Object.fromEntries(settings.map((field) => [field.name, field.defaultValue])),
    ).toMatchObject({
      graphics_api: 'Vulkan',
      internal_resolution: 'native',
      enable_vsync: false,
      region: 'Auto-Select',
      new_3ds_mode: true,
      cpu_clock_speed: 100,
      limit_speed_percent: 100,
      stereoscopic_3d_mode: 'Off',
    })
  })
})
