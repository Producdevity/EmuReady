import { describe, expect, it } from 'vitest'
import { toCustomFieldValueRows, toPrismaCustomFieldValue } from './prisma-json'

describe('Prisma JSON values', () => {
  it('preserves JSON-compatible custom field values', () => {
    expect(
      toPrismaCustomFieldValue({
        enabled: true,
        values: ['quality', 60, null],
      }),
    ).toEqual({
      enabled: true,
      values: ['quality', 60, null],
    })
  })

  it('rejects non-plain objects instead of converting them to empty records', () => {
    expect(() => toPrismaCustomFieldValue(new Date('2026-01-01T00:00:00.000Z'))).toThrow(
      'Invalid input for field: customFieldValues',
    )
  })

  it('makes a row only for settings that have an answer', () => {
    expect(
      toCustomFieldValueRows([
        { customFieldDefinitionId: 'off', value: false },
        { customFieldDefinitionId: 'zero', value: 0 },
        { customFieldDefinitionId: 'blank', value: '' },
        { customFieldDefinitionId: 'unset', value: null },
        { customFieldDefinitionId: 'missing' },
      ]),
    ).toEqual([
      { customFieldDefinitionId: 'off', value: false },
      { customFieldDefinitionId: 'zero', value: 0 },
    ])
  })
})
