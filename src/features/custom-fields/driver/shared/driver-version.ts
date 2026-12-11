import { type DriverRelease } from './driver-version.schemas'

const FILE_SEPARATOR = '|||'

export function buildDriverValue(label: string, filename: string): string {
  return `${label}${FILE_SEPARATOR}${filename}`
}

/** Listed drivers carry their filename. Typed drivers are plain text. */
export function isListedDriverValue(value: string): boolean {
  return value.includes(FILE_SEPARATOR)
}

export function getDriverLabel(value: string): string {
  return value.split(FILE_SEPARATOR)[0] ?? value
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

/** The driver file an answer names, or null when the answer only holds a label. */
export function findDriverFile(answer: string): string | null {
  const withoutRepository = getDriverLabel(answer)
    .trim()
    .replace(/^\[[^\]]*\]\s*/, '')
  const file = normalizeFilename(getDriverFilename(answer) || withoutRepository)
  return /\.(adpkg|zip)$/i.test(file) ? file : null
}

export function findDriverReleaseByFilename(
  releases: DriverRelease[] | null | undefined,
  filename: string | null | undefined,
): DriverRelease | null {
  const file = normalizeFilename(filename)
  if (!releases || !file) return null
  return releases.find((release) => getDriverFilename(release.value) === file) ?? null
}
