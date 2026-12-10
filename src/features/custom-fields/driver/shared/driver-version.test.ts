import { describe, expect, it } from 'vitest'
import {
  findDriverReleaseByFilename,
  normalizeFilename,
  reconcileDriverValue,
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

  it('finds the exact file of a release that publishes several', () => {
    expect(findDriverReleaseByFilename(releases, 'turnip_B_Gmem.zip')).toBe(releases[2])
    expect(findDriverReleaseByFilename(releases, '/gpu_drivers/turnip_B.zip')).toBe(releases[1])
  })

  it('reconciles plain filename to canonical value', () => {
    expect(reconcileDriverValue('turnip_A.zip', releases)).toBe('[Repo] Turnip A|||turnip_A.zip')
  })

  it('returns null when current is already canonical or not found', () => {
    expect(reconcileDriverValue('[Repo] Turnip A|||turnip_A.zip', releases)).toBeNull()
    expect(reconcileDriverValue('unknown.zip', releases)).toBeNull()
  })
})
