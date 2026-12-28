import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  customField,
  customFieldInput,
} from '@/features/emulators/custom-field-definitions/tests/fixtures'
import { CustomFieldType } from '@orm'
import { FieldFormSchema, type FieldFormValues, toFieldFormValues } from './field-form'

function parse(overrides: Partial<FieldFormValues> = {}) {
  return FieldFormSchema.safeParse({ ...toFieldFormValues(customField()), ...overrides })
}

describe('custom field form values', () => {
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
        options: [{ value: '', label: '' }],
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

  it('rejects a default that is not an option', () => {
    const result = parse({
      type: CustomFieldType.SELECT,
      options: [{ value: 'vulkan', label: 'Vulkan' }],
      defaultValue: 'opengl',
    })
    expect(result.error && z.flattenError(result.error).fieldErrors.defaultValue).toEqual([
      'The default must match an option value.',
    ])
  })
})
