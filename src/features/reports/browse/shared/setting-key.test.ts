import { describe, expect, it } from 'vitest'
import { MAX_SETTING_KEY_LENGTH, settingKey } from './setting-key'

describe('settingKey', () => {
  it.each([
    ['Turnip 25.3', 'turnip v25.3'],
    ['  Turnip   v25.3 ', 'TURNIP 25.3'],
    ['v0.0.4', '0.0.4'],
    ['Système', 'systeme'],
  ])('reads %j and %j as one value', (first, second) => {
    expect(settingKey(first)).toBe(settingKey(second))
  })

  it.each([
    ['Turnip 25.3', 'Turnip 25.0'],
    ['0.0.4', '0.0.4-rc3'],
    ['Vulkan', 'ulkan'],
    ['rev3', 're3'],
  ])('keeps %j and %j apart', (first, second) => {
    expect(settingKey(first)).not.toBe(settingKey(second))
  })

  it('shortens a long answer to a key that the filter accepts', () => {
    expect(settingKey('x'.repeat(MAX_SETTING_KEY_LENGTH + 1))).toHaveLength(MAX_SETTING_KEY_LENGTH)
  })
})
