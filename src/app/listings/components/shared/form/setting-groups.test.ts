import { describe, expect, it } from 'vitest'
import {
  AVERAGE_FPS_FIELD_NAME,
  DRIVER_VERSION_FIELD_NAME,
  EMULATOR_VERSION_FIELD_NAME,
} from '@/constants/customFields'
import { customField } from '@/features/reports/last-settings/tests/fixtures'
import { CustomFieldType } from '@orm'
import {
  findDetailSettings,
  groupSettings,
  isChangedSetting,
  isListedSetting,
} from './setting-groups'

const fields = [
  customField(1, CustomFieldType.TEXT, { name: EMULATOR_VERSION_FIELD_NAME }),
  customField(2, CustomFieldType.BOOLEAN, { defaultValue: true }),
  customField(3, CustomFieldType.RANGE, { defaultValue: 5 }),
  customField(4, CustomFieldType.TEXT, { isRequired: true }),
  customField(5, CustomFieldType.TEXT, { name: AVERAGE_FPS_FIELD_NAME }),
]

function listed(values: unknown[]) {
  const answers = values.map((value) => ({ value }))
  return groupSettings(fields)
    .flatMap((group) => group.settings)
    .filter((setting) => isListedSetting(setting, answers))
    .map((setting) => setting.index)
}

describe('groupSettings', () => {
  it('keeps the place of each setting and leaves out details of the report', () => {
    const settings = groupSettings(fields).flatMap((group) => group.settings)
    expect(settings.map((setting) => setting.index)).toEqual([1, 2, 3])
  })
})

it('finds the details of the report by name', () => {
  expect(
    findDetailSettings(fields, [EMULATOR_VERSION_FIELD_NAME, DRIVER_VERSION_FIELD_NAME]).map(
      (setting) => setting.index,
    ),
  ).toEqual([0])
})

describe('isListedSetting', () => {
  it('lists only what needs an answer while nothing was changed', () => {
    expect(listed(['', true, 5, '', ''])).toEqual([3])
  })

  it('lists changed settings, also when an older report holds the number as text', () => {
    expect(listed(['', false, '5', 'x', ''])).toEqual([1, 3])
    expect(listed(['', true, 6, 'x', ''])).toEqual([2, 3])
  })
})

it('does not count a setting without an answer as changed', () => {
  expect(isChangedSetting({ index: 0, field: fields[1] }, [{ value: null }])).toBe(false)
})
