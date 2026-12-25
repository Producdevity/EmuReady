import { describe, expect, it } from 'vitest'
import { customField } from '@/features/reports/last-settings/tests/fixtures'
import { CustomFieldType } from '@orm'
import { countChangedSettings, groupSettings } from './setting-groups'

const general = { id: 'general', name: 'General', displayOrder: 0 }
const graphics = { id: 'graphics', name: 'Graphics', displayOrder: 1 }

function setting(
  id: number,
  category: typeof general | null,
  overrides: Parameters<typeof customField>[2] = {},
) {
  const field = customField(id, CustomFieldType.TEXT, {
    categoryId: category?.id ?? null,
    ...overrides,
  })
  return { ...field, category }
}

describe('groupSettings', () => {
  it('keeps the first category and settings without a default in view', () => {
    const fields = [
      setting(1, graphics, { defaultValue: 'Vulkan', isRequired: true }),
      setting(2, graphics, { isRequired: true }),
      setting(3, general),
      setting(4, null),
    ]
    const { shown, groups } = groupSettings(fields)

    expect(shown.map(({ index }) => index)).toEqual([2, 1, 3])
    expect(groups).toEqual([
      { id: 'graphics', name: 'Graphics', settings: [expect.objectContaining({ index: 0 })] },
    ])
  })

  it('shows every setting of an emulator without categories', () => {
    const { shown, groups } = groupSettings([setting(1, null), setting(2, null)])
    expect(shown).toHaveLength(2)
    expect(groups).toEqual([])
  })
})

it('counts answers that differ from the default', () => {
  const { shown } = groupSettings([
    setting(1, null, { defaultValue: 'Vulkan' }),
    setting(2, null, { defaultValue: 'Vulkan' }),
    setting(3, null),
    setting(4, null),
    setting(5, null, { defaultValue: true }),
  ])
  const answers = ['Vulkan', 'OpenGL', '1.2', '', false].map((value) => ({ value }))
  expect(countChangedSettings(shown, answers)).toBe(3)
})
