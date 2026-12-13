import { describe, expect, it } from 'vitest'
import { osName } from './game-report-hardware'

describe('osName', () => {
  it('adds the version to the system name', () => {
    expect(osName('Windows', '11 Pro')).toBe('Windows 11 Pro')
  })

  it('keeps a version that already names the system', () => {
    expect(osName('Windows', 'Windows 10')).toBe('Windows 10')
    expect(osName('Windows', 'windows 11 home ')).toBe('windows 11 home')
    expect(osName('Linux', 'Arch Linux')).toBe('Arch Linux')
  })

  it('shows the system name alone without a version', () => {
    expect(osName('Linux', '')).toBe('Linux')
    expect(osName('Linux', '  ')).toBe('Linux')
  })
})
