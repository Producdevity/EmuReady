import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { CustomFieldInputSchema } from '@/features/emulators/custom-field-definitions/shared/definition.schemas'
import {
  customField,
  customFieldInput,
} from '@/features/emulators/custom-field-definitions/tests/fixtures'
import { CustomFieldType } from '@orm'
import { createSettingDraft, readSettingDraft, type SettingDraft } from './setting-draft'

function parse(overrides: Partial<SettingDraft> = {}) {
  const draft = { ...createSettingDraft(customField()), ...overrides }
  return CustomFieldInputSchema.safeParse({ ...readSettingDraft(draft), categoryId: null })
}

describe('setting draft', () => {
  it('saves an unchanged field as it was', () => {
    expect(parse().data).toEqual(customFieldInput())
  })

  it('keeps zero as a limit and a default', () => {
    expect(parse({ rangeMin: '-10', rangeMax: '0', defaultValue: '0' }).data).toMatchObject({
      rangeMin: -10,
      rangeMax: 0,
      defaultValue: 0,
    })
  })

  it.each([
    { rangeMin: '', rangeMax: '10' },
    { rangeMin: '0', rangeMax: '' },
    { rangeMin: '10', rangeMax: '10' },
  ])('rejects the range $rangeMin to $rangeMax', (range) => {
    const result = parse({ ...range, defaultValue: '' })
    expect(result.error && z.flattenError(result.error).fieldErrors.rangeMin).toEqual([
      'The minimum must be below the maximum.',
    ])
  })

  it('drops the settings of another type', () => {
    expect(
      parse({
        type: CustomFieldType.BOOLEAN,
        options: [{ key: 'a', value: '', label: '' }],
        placeholder: 'left over',
        defaultValue: 'false',
      }).data,
    ).toMatchObject({
      options: [],
      placeholder: null,
      defaultValue: false,
      rangeMin: null,
      rangeMax: null,
      rangeUnit: null,
      rangeDecimals: null,
    })
  })

  it('reads a range default stored as text', () => {
    expect(createSettingDraft(customField({ defaultValue: '1.50' })).defaultValue).toBe('1.5')
  })

  it('rejects a default that is not an option', () => {
    const result = parse({
      type: CustomFieldType.SELECT,
      options: [{ key: 'a', value: 'vulkan', label: 'Vulkan' }],
      defaultValue: 'opengl',
    })
    expect(result.error && z.flattenError(result.error).fieldErrors.defaultValue).toEqual([
      'The default must match an option value.',
    ])
  })
})
