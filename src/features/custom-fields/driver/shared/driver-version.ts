import { type DriverRelease } from './driver-version.schemas'

const FILE_SEPARATOR = '|||'

export function buildDriverValue(label: string, filename: string): string {
  return `${label}${FILE_SEPARATOR}${filename}`
}

export function getDriverFilename(value: string): string | null {
  return value.split(FILE_SEPARATOR)[1] ?? null
}

export function normalizeFilename(input: string | null | undefined): string {
  if (!input) return ''
  const str = String(input).trim()
  if (!str) return ''
  const parts = str.split('/')
  return parts[parts.length - 1] || str
}

export function findDriverReleaseByFilename(
  releases: DriverRelease[] | null | undefined,
  filename: string | null | undefined,
): DriverRelease | null {
  const file = normalizeFilename(filename)
  if (!releases || !file) return null
  return releases.find((release) => getDriverFilename(release.value) === file) ?? null
}

export function reconcileDriverValue(
  currentValue: string | null | undefined,
  releases: DriverRelease[] | null | undefined,
): string | null {
  const current = String(currentValue ?? '').trim()
  if (!current || current.includes(FILE_SEPARATOR)) return null
  const match = findDriverReleaseByFilename(releases, current)
  return match ? match.value : null
}
