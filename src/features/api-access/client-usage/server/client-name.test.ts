import { describe, expect, it } from 'vitest'
import { clientName } from './client-name'

describe('clientName', () => {
  it.each([
    ['GameNative/1.4.2', 'GameNative'],
    ['EmuReady/12 CFNetwork/1568.200.51 Darwin/24.1.0', 'EmuReady'],
    ['My%20App/3 CFNetwork/1568.200.51', 'My App'],
    ['okhttp/4.12.0', 'okhttp'],
    ['python-requests/2.32.3', 'python-requests'],
    ['Playnite', 'Playnite'],
    ['MyApp (Linux; Android 15; Pixel 9)', 'MyApp'],
  ])('reads the app name from %s', (userAgent, name) => {
    expect(clientName(userAgent)).toBe(name)
  })

  it('groups every browser under one name', () => {
    expect(clientName('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36')).toBe(
      'browser',
    )
  })

  it.each([
    [null],
    [''],
    ['/1.0'],
    ['someone@example.com/1.0'],
    ['203.0.113.7'],
    ['<script>/1'],
    ['a'.repeat(33)],
  ])('does not keep %s as a name', (userAgent) => {
    expect(clientName(userAgent)).toBe('unknown')
  })
})
