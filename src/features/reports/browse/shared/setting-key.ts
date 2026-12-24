import { normalizeString, normalizeWhitespace } from '@/utils/text'

/** Free text holds one answer in several spellings: "Turnip 25.3" and "turnip v25.3" are the same. */
export function settingKey(label: string): string {
  return normalizeWhitespace(normalizeString(label)).replace(/\bv(?=\d)/g, '')
}
