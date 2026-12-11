import { pickBy, isNullish } from 'remeda'

export function filterNullAndEmpty<T extends Record<string, unknown>>(obj: T) {
  return pickBy(obj, (value) => {
    if (isNullish(value)) return false

    if (Array.isArray(value)) return value.length > 0

    if (typeof value === 'string') return value.trim().length > 0

    return true
  })
}
