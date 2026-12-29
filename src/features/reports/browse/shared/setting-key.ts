import { normalizeString, normalizeWhitespace } from '@/utils/text'

export const MAX_SETTING_KEY_LENGTH = 200

/** Free text holds one answer in several spellings: "Turnip 25.3" and "turnip v25.3" are the same. */
export function settingKey(label: string): string {
  return normalizeWhitespace(normalizeString(label))
    .replace(/\bv(?=\d)/g, '')
    .slice(0, MAX_SETTING_KEY_LENGTH)
    .trimEnd()
}
