export function pluralize(word: string, count: number | undefined) {
  return count === 1 ? word : `${word}s`
}

export function formatCountLabel(word: string, count: number) {
  return `${count.toLocaleString('en')} ${pluralize(word, count)}`
}

export function normalizeWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

export function normalizeString(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function bytesToHuman(bytes?: number): string | null {
  if (!bytes || bytes <= 0) return null
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), sizes.length - 1)
  const val = bytes / Math.pow(1024, i)
  return `${val.toFixed(1)} ${sizes[i]}`
}

const NAMES_SHOWN = 2

/** "A", "A or B", "A, B or 2 more". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= NAMES_SHOWN) return names.join(' or ')
  const shown = names.slice(0, NAMES_SHOWN).join(', ')
  return `${shown} or ${names.length - NAMES_SHOWN} more`
}

/** Lets a line break between the names of "Ryujinx/Ryubing". */
export function breakAfterSlash(name: string): string {
  return name.replaceAll('/', '/\u200b')
}
