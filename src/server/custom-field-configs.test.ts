import { describe, expect, it } from 'vitest'
import { CustomFieldType } from '@orm'
import { CUSTOM_FIELD_CONFIGS } from '../../prisma/seeders/customFieldConfigsSeeder'
import { emulators } from '../../prisma/seeders/emulatorsSeeder'

describe.each(CUSTOM_FIELD_CONFIGS)('$emulator custom field configuration', (item) => {
  it('belongs to a seeded emulator', () => {
    expect(emulators.map((emulator) => emulator.name)).toContain(item.emulator)
  })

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
})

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
