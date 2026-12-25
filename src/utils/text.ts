export function pluralize(word: string, count: number | undefined) {
  return count === 1 ? word : `${word}s`
}

export function formatCountLabel(word: string, count: number) {
  return `${count.toLocaleString('en')} ${pluralize(word, count)}`
}

export function truncateText(text: string, maxLength: number): string {
  return text.length > maxLength ? `${text.substring(0, maxLength)}...` : text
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
