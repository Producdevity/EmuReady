import { describe, expect, it } from 'vitest'
import { identifyApiClient } from './api-client'

const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'

function identify(userAgent: string) {
  return identifyApiClient(new Headers({ 'user-agent': userAgent }))
}

describe('identifyApiClient', () => {
  it.each([
    ['GameNative/1.4.2', 'GameNative', '1.4.2'],
    ['EmuReady/1.1.8+46', 'EmuReady', '1.1.8+46'],
    ['EmuReady/12 CFNetwork/1568.200.51 Darwin/24.1.0', 'EmuReady', '12'],
    ['My%20App/3 CFNetwork/1568.200.51', 'My App', '3'],
    ['MyApp/v2.0-beta.1 (Linux; Android 15; Pixel 9)', 'MyApp', 'v2.0-beta.1'],
    ['MyApp 1.2.3 (iPhone; iOS 27.0)', 'MyApp', '1.2.3'],
    ['MyApp 1.2 CFNetwork/1568.200.51', 'MyApp', '1.2'],
    ['MyApp 1.2', 'MyApp', '1.2'],
    ['My App 2/3.1', 'My App 2', '3.1'],
    ['python-requests/2.32.3', 'python-requests', '2.32.3'],
  ])('reads the name and version from %s', (userAgent, name, version) => {
    expect(identify(userAgent)).toEqual({ name, version })
  })

  it.each([
    ['Playnite', 'Playnite'],
    ['MyApp (Linux; Android 15; Pixel 9)', 'MyApp'],
    ['MyApp/', 'MyApp'],
    ['MyApp/someone@example.com', 'MyApp'],
    ['MyApp/john_doe', 'MyApp'],
    ['MyApp/<script>', 'MyApp'],
    [`MyApp/${'1'.repeat(33)}`, 'MyApp'],
  ])('keeps only the name of %s', (userAgent, name) => {
    expect(identify(userAgent)).toEqual({ name, version: '' })
  })

  it('names a partner website that calls from a browser by its address', () => {
    const headers = new Headers({
      'user-agent': CHROME,
      origin: 'https://eden-emulator-github-io.vercel.app',
    })
    expect(identifyApiClient(headers)).toEqual({
      name: 'eden-emulator-github-io.vercel.app',
      version: '',
    })
  })

  it.each([
    [{ 'user-agent': CHROME }],
    [{ 'user-agent': CHROME, origin: 'https://someone.example.com' }],
    [{ 'user-agent': CHROME, origin: 'null' }],
  ])('groups every other browser under one name', (headers) => {
    expect(identifyApiClient(new Headers(headers))).toEqual({ name: 'browser', version: '' })
  })

  it('counts a request without a User-Agent as unknown', () => {
    expect(identifyApiClient(new Headers())).toEqual({ name: 'unknown', version: '' })
  })

  it.each([
    [''],
    ['/1.0'],
    ['someone@example.com/1.0'],
    ['203.0.113.7'],
    ['<script>/1'],
    [`${'a'.repeat(65)}/1.0`],
  ])('does not keep "%s" as a name', (userAgent) => {
    expect(identify(userAgent)).toEqual({ name: 'unknown', version: '' })
  })
})
