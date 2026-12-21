import { describe, expect, it } from 'vitest'
import { parseApiClient } from './api-client'

describe('parseApiClient', () => {
  it.each([
    ['GameNative/1.4.2', 'GameNative', '1.4.2'],
    ['EmuReady/1.1.8+46', 'EmuReady', '1.1.8+46'],
    ['EmuReady/12 CFNetwork/1568.200.51 Darwin/24.1.0', 'EmuReady', '12'],
    ['My%20App/3 CFNetwork/1568.200.51', 'My App', '3'],
    ['MyApp/2.0-beta.1 (Linux; Android 15; Pixel 9)', 'MyApp', '2.0-beta.1'],
    ['python-requests/2.32.3', 'python-requests', '2.32.3'],
  ])('reads the name and version from %s', (userAgent, name, version) => {
    expect(parseApiClient(userAgent)).toEqual({ name, version })
  })

  it.each([
    ['Playnite', 'Playnite'],
    ['MyApp (Linux; Android 15; Pixel 9)', 'MyApp'],
    ['MyApp/', 'MyApp'],
    ['MyApp/someone@example.com', 'MyApp'],
    ['MyApp/<script>', 'MyApp'],
    [`MyApp/${'1'.repeat(33)}`, 'MyApp'],
  ])('keeps only the name of %s', (userAgent, name) => {
    expect(parseApiClient(userAgent)).toEqual({ name, version: '' })
  })

  it('groups every browser under one name without a version', () => {
    expect(
      parseApiClient('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'),
    ).toEqual({ name: 'browser', version: '' })
  })

  it.each([
    [null],
    [''],
    ['/1.0'],
    ['someone@example.com/1.0'],
    ['203.0.113.7'],
    ['<script>/1'],
    [`${'a'.repeat(33)}/1.0`],
  ])('does not keep %s as a name', (userAgent) => {
    expect(parseApiClient(userAgent)).toEqual({ name: 'unknown', version: '' })
  })
})
