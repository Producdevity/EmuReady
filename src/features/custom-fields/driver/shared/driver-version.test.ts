import { describe, expect, it } from 'vitest'
import {
  findDriverFile,
  findDriverReleaseByFilename,
  normalizeFilename,
  getDriverLabel,
  isListedDriverValue,
} from './driver-version'
import { type DriverRelease } from './driver-version.schemas'

const releases: DriverRelease[] = [
  { label: '[Repo] Turnip A', value: '[Repo] Turnip A|||turnip_A.zip' },
  { label: '[Repo] Turnip B (turnip_B.zip)', value: '[Repo] Turnip B|||turnip_B.zip' },
  {
    label: '[Repo] Turnip B (turnip_B_Gmem.zip)',
    value: '[Repo] Turnip B (turnip_B_Gmem.zip)|||turnip_B_Gmem.zip',
  },
]

describe('driver version values', () => {
  it('normalizes filename from path', () => {
    expect(normalizeFilename('/a/b/c/file.zip')).toBe('file.zip')
    expect(normalizeFilename('file.zip')).toBe('file.zip')
    expect(normalizeFilename('')).toBe('')
  })

  it.each([
    ['[Repo] Turnip A|||turnip_A.zip', 'turnip_A.zip'],
    ['[Repo] turnip_A.adpkg', 'turnip_A.adpkg'],
    ['[Repo] turnip_A.adpkg|||', 'turnip_A.adpkg'],
    ['/gpu_drivers/turnip_A.zip', 'turnip_A.zip'],
    ['[Repo] Turnip A', null],
    ['Default System Driver', null],
    ['', null],
  ])('finds the file that "%s" names', (answer, file) => {
    expect(findDriverFile(answer)).toBe(file)
  })

  it('finds the exact file of a release that publishes several', () => {
    expect(findDriverReleaseByFilename(releases, 'turnip_B_Gmem.zip')).toBe(releases[2])
    expect(findDriverReleaseByFilename(releases, '/gpu_drivers/turnip_B.zip')).toBe(releases[1])
  })

  it('tells a listed driver from typed text', () => {
    expect(isListedDriverValue('[Repo] Turnip A|||turnip_A.zip')).toBe(true)
    expect(isListedDriverValue('turnip_A.zip')).toBe(false)
  })

  it('shows the name of a listed driver without its filename', () => {
    expect(getDriverLabel('[Repo] Turnip A|||turnip_A.zip')).toBe('[Repo] Turnip A')
    expect(getDriverLabel('My own driver')).toBe('My own driver')
  })
})
