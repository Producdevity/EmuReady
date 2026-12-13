import { describe, expect, it } from 'vitest'
import { type CustomFieldConfig } from '@/features/emulators/custom-field-config/shared/config.schemas'
import { isPlaceholderLikeEmulatorVersion } from '@/server/services/submission-risk.service'
import { CustomFieldType } from '@orm'
import {
  buildCustomFieldConfig,
  toFieldName,
  XENDROID_EXCLUDED_SETTINGS,
  XENDROID_UPSTREAM_SNAPSHOTS,
  type UpstreamSetting,
} from '../../prisma/seeders/custom-fields/emulators/xendroid/definitions'
import { planCustomFieldSync, type ExistingEmulator } from '../../prisma/seeders/custom-fields/sync'
import { emulators } from '../../prisma/seeders/emulatorsSeeder'

const REPORT_FIELD_NAMES = [
  'emulator_version',
  'dynamic_driver_version',
  'game_version',
  'average_fps',
  'media_url',
  'youtube',
]
const excludedKeys = Object.values(XENDROID_EXCLUDED_SETTINGS).flat()

function duplicates(values: string[]) {
  return values.filter((value, index) => values.indexOf(value) !== index)
}

function getSnapshot(emulator: string) {
  const snapshot = XENDROID_UPSTREAM_SNAPSHOTS.find((item) => item.emulator === emulator)
  if (!snapshot) throw new Error(`Missing snapshot for ${emulator}`)
  return snapshot
}

function getDefaults(emulator: string, names: string[]) {
  const fields = buildCustomFieldConfig(getSnapshot(emulator)).fields
  return Object.fromEntries(
    names.map((name) => [name, fields.find((field) => field.name === name)?.defaultValue]),
  )
}

function toExisting(config: CustomFieldConfig): ExistingEmulator {
  return {
    id: 'emulator',
    name: 'XenDroid',
    customFieldCategories: config.categories.map((category) => ({
      id: category.name,
      name: category.name,
      displayOrder: category.displayOrder,
    })),
    customFieldDefinitions: config.fields.map(({ category, options, ...field }) => ({
      ...field,
      id: field.name,
      category: category === null ? null : { name: category },
      options: options.length > 0 ? options : null,
      _count: { listingValues: 0, pcListingValues: 0 },
    })),
  }
}

function storedValue(setting: UpstreamSetting, value: unknown) {
  if (setting.type === 'bool') return value === 'true'
  if (setting.type === 'int' || setting.type === 'double') return Number(value)
  return value
}

describe.each(XENDROID_UPSTREAM_SNAPSHOTS)('$emulator custom fields', (snapshot) => {
  const config = buildCustomFieldConfig(snapshot)
  const included = snapshot.settings.filter((setting) => !excludedKeys.includes(setting.key))

  it('belongs to a seeded emulator', () => {
    expect(emulators.map((emulator) => emulator.name)).toContain(snapshot.emulator)
  })

  it('maps field names back to exactly one native key', () => {
    expect(duplicates(snapshot.settings.map(toFieldName))).toEqual([])
    expect(
      included.filter((item) => toFieldName(item) !== item.key).map((item) => item.key),
    ).toEqual(['use_50Hz_mode'])
  })

  it('covers every included setting and nothing else', () => {
    expect(config.fields.map((field) => field.name).sort()).toEqual(
      [...REPORT_FIELD_NAMES, ...included.map(toFieldName)].sort(),
    )
  })

  it('keeps upstream types, values, ranges, defaults and screens', () => {
    for (const setting of included) {
      const field = config.fields.find((item) => item.name === toFieldName(setting))
      expect(field, setting.key).toBeDefined()
      if (!field) continue

      expect(field.label, setting.key).toBe(setting.label)
      expect(field.category, setting.key).toBe(setting.screen)
      if (setting.control === 'slider') {
        expect([field.rangeMin, field.rangeMax]).toEqual([setting.min, setting.max])
      }
      if (field.type === CustomFieldType.SELECT) {
        expect(field.options.map((option) => [option.value, option.label])).toEqual(setting.options)
      }
      if (setting.default === '' && field.type === CustomFieldType.SELECT) {
        expect(['bilinear', 'none'], setting.key).toContain(field.defaultValue)
      } else if (setting.type === 'double') {
        expect(Number(field.defaultValue), setting.key).toBeCloseTo(Number(setting.default), 6)
      } else {
        const value =
          typeof field.defaultValue === 'string'
            ? storedValue(setting, field.defaultValue)
            : field.defaultValue
        expect(value, setting.key).toBe(storedValue(setting, setting.default))
      }
    }
  })

  it('requires only the emulator and driver versions', () => {
    expect(config.fields.filter((field) => field.isRequired).map((field) => field.name)).toEqual([
      'emulator_version',
      'dynamic_driver_version',
    ])
  })

  it('shows an example emulator version that review flags when someone copies it', () => {
    const field = config.fields.find((item) => item.name === 'emulator_version')
    expect(isPlaceholderLikeEmulatorVersion(field?.placeholder)).toBe(true)
  })

  it('puts the report fields first, then the screens in upstream order', () => {
    expect(config.categories.map((category) => category.name)).toEqual([
      'Report Details',
      ...new Set(included.map((setting) => setting.screen)),
    ])
    expect(config.fields.map((field) => field.displayOrder)).toEqual(
      config.fields.map((_, index) => index),
    )
  })

  it('creates everything on the first sync and changes nothing on the second', () => {
    const empty = { ...toExisting(config), customFieldCategories: [], customFieldDefinitions: [] }
    const first = planCustomFieldSync(empty, config)
    expect(first.categoriesToCreate).toEqual(config.categories)
    expect(first.fieldsToCreate).toEqual(config.fields)

    expect(planCustomFieldSync(toExisting(config), config)).toMatchObject({
      categoriesToCreate: [],
      categoriesToUpdate: [],
      fieldsToCreate: [],
      fieldsToUpdate: [],
      untouchedFields: [],
    })
  })
})

describe('XenDroid upstream differences', () => {
  it('excludes only keys that exist upstream, each for one reason', () => {
    const keys = XENDROID_UPSTREAM_SNAPSHOTS.flatMap((item) => item.settings.map(({ key }) => key))
    expect(duplicates(excludedKeys)).toEqual([])
    expect(excludedKeys.filter((key) => !keys.includes(key))).toEqual([])
  })

  it('uses the defaults of a fresh install instead of the settings screen fallback', () => {
    expect(
      getDefaults('XenDroid', ['framerate_limit', 'vulkan_in_pass_resolve', 'turnip_debug']),
    ).toEqual({ framerate_limit: '0', vulkan_in_pass_resolve: false, turnip_debug: 'sysmem' })
    expect(
      getDefaults('Xendroid+', [
        'framerate_limit',
        'postprocess_dither',
        'postprocess_ffx_fsr_max_upsampling_passes',
        'postprocess_ffx_fsr_sharpness_reduction',
        'present_safe_area_x',
      ]),
    ).toEqual({
      framerate_limit: '0',
      postprocess_dither: true,
      postprocess_ffx_fsr_max_upsampling_passes: 4,
      postprocess_ffx_fsr_sharpness_reduction: '0.2',
      present_safe_area_x: 90,
    })
  })

  it('keeps the defaults that differ between the two emulators', () => {
    const names = ['apu_max_queued_frames', 'use_dedicated_xma_thread']
    expect(getDefaults('XenDroid', names)).toEqual({
      apu_max_queued_frames: 8,
      use_dedicated_xma_thread: true,
    })
    expect(getDefaults('Xendroid+', names)).toEqual({
      apu_max_queued_frames: 12,
      use_dedicated_xma_thread: false,
    })
  })
})

describe('planCustomFieldSync', () => {
  const config = buildCustomFieldConfig(getSnapshot('XenDroid'))

  it('refuses to change the type of an existing field', () => {
    const existing = toExisting(config)
    existing.customFieldDefinitions[0].type = CustomFieldType.SELECT
    expect(() => planCustomFieldSync(existing, config)).toThrow(
      'emulator_version is SELECT, expected TEXT',
    )
  })

  it('updates only what differs and leaves unknown fields alone', () => {
    const existing = toExisting(config)
    existing.customFieldDefinitions[0].label = 'Version'
    existing.customFieldDefinitions.push({
      ...existing.customFieldDefinitions[2],
      id: 'admin_field',
      name: 'admin_field',
    })
    const plan = planCustomFieldSync(existing, config)
    expect(plan.fieldsToUpdate.map((update) => update.changes)).toEqual([
      [{ attribute: 'label', from: 'Version', to: 'Emulator Version' }],
    ])
    expect(plan.untouchedFields).toEqual(['admin_field'])
    expect(plan.fieldsToCreate).toEqual([])
  })
})
