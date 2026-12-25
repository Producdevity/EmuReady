import { type z } from 'zod'

/** Reads `a,b`, a repeated parameter, and the JSON lists that older addresses hold. */
export function readList(params: URLSearchParams, key: string): string[] {
  return params.getAll(key).flatMap((value) => readJsonList(value) ?? value.split(','))
}

function readJsonList(value: string): string[] | null {
  const text = value.startsWith('%') ? decodeText(value) : value
  if (!text.startsWith('[') && !text.startsWith('"')) return null
  try {
    const parsed: unknown = JSON.parse(text)
    return (Array.isArray(parsed) ? parsed : [parsed]).map(String)
  } catch {
    return []
  }
}

export function decodeText(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/** Keeps the values the schema knows, each one once. */
export function validValues<T>(values: string[], schema: z.ZodType<T>, max: number): T[] {
  const known = values.flatMap((value) => {
    const parsed = schema.safeParse(value)
    return parsed.success ? [parsed.data] : []
  })
  return [...new Set(known)].slice(0, max)
}

export function readWholeNumber(params: URLSearchParams, key: string): number | null {
  const value = params.get(key)
  return value !== null && /^\d{1,10}$/.test(value) ? Number(value) : null
}

/** A null or empty value leaves the parameter out. */
export function writeParam(
  params: URLSearchParams,
  key: string,
  value: string | number | true | readonly (string | number)[] | null,
) {
  const text = Array.isArray(value) ? value.join(',') : String(value ?? '')
  if (text) params.set(key, text)
  else params.delete(key)
}

/** The query with commas and colons as they are, which every browser reads back. */
export function addressQuery(params: URLSearchParams): string {
  return params.toString().replaceAll('%2C', ',').replaceAll('%3A', ':')
}
