import { describe, expect, it } from 'vitest'
import { type ConfigEmulatorRecord } from '@/features/emulators/custom-field-config/server/persistence/config.prisma'
import { CustomFieldType } from '@orm'
import {
  renderEmulatorModule,
  repairLegacyFields,
  toModuleName,
} from '../../prisma/seeders/custom-fields/codegen'
import { defineCustomFieldConfig } from '../../prisma/seeders/custom-fields/config'
import { EMULATOR_VERSION_FIELD } from '../../prisma/seeders/custom-fields/reportFields'

describe('custom field config export', () => {
  it('derives a file name from the emulator name', () => {
    expect(toModuleName('Ryujinx/Ryubing')).toBe('ryujinx-ryubing')
    expect(toModuleName('Xendroid+')).toBe('xendroid')
    expect(toModuleName('Yaba Sanshiro')).toBe('yaba-sanshiro')
  })

  it('writes shared report fields by name, leaves out empty attributes and puts uncategorized fields last', () => {
    const config = defineCustomFieldConfig([
      [null, [{ name: 'notes', label: 'Notes', type: CustomFieldType.TEXTAREA }]],
      ['General', [EMULATOR_VERSION_FIELD]],
    ])
    const source = renderEmulatorModule('Example', config)

    expect(source).toContain('["General", [EMULATOR_VERSION_FIELD]], [null, [{ name: "notes"')
    expect(source).toContain("import { EMULATOR_VERSION_FIELD } from '../reportFields'")
    expect(source).not.toContain('placeholder')
    expect(source).not.toContain('isRequired')
  })
})

describe('older stored fields', () => {
  function record(field: Partial<ConfigEmulatorRecord['customFieldDefinitions'][number]>) {
    return {
      id: 'emulator',
      verifiedDevelopers: [],
      customFieldCategories: [],
      customFieldDefinitions: [
        {
          id: 'field',
          name: 'field',
          label: 'Field',
          type: CustomFieldType.TEXT,
          category: null,
          options: null,
          defaultValue: null,
          placeholder: null,
          rangeMin: null,
          rangeMax: null,
          rangeUnit: null,
          rangeDecimals: null,
          isRequired: false,
          displayOrder: 0,
          categoryOrder: 0,
          _count: { listingValues: 0, pcListingValues: 0 },
          ...field,
        },
      ],
    } satisfies ConfigEmulatorRecord
  }

  it('gives a range without bounds the bounds the report form uses', () => {
    const repaired = repairLegacyFields(record({ type: CustomFieldType.RANGE, defaultValue: 1 }))
    expect(repaired.record.customFieldDefinitions[0]).toMatchObject({ rangeMin: 0, rangeMax: 100 })
    expect(repaired.repairs).toHaveLength(1)
  })

  it('turns a select default written as a label into its value', () => {
    const repaired = repairLegacyFields(
      record({
        type: CustomFieldType.SELECT,
        options: [{ value: 'alsa', label: 'ALSA' }],
        defaultValue: 'ALSA',
      }),
    )
    expect(repaired.record.customFieldDefinitions[0]?.defaultValue).toBe('alsa')
  })

  it('leaves valid fields alone', () => {
    const valid = record({
      type: CustomFieldType.SELECT,
      options: [{ value: 'alsa', label: 'ALSA' }],
      defaultValue: 'alsa',
    })
    expect(repairLegacyFields(valid)).toEqual({ record: valid, repairs: [] })
  })
})
