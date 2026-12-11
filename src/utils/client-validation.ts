import { type ZodSchema } from 'zod'

export function safeParseJSON<T>(text: string, schema: ZodSchema<T>, fallback: T): T {
  try {
    const parsed = JSON.parse(text)
    const result = schema.safeParse(parsed)

    if (result.success) {
      return result.data
    }

    console.warn('Validation failed:', result.error.flatten())
    return fallback
  } catch (error) {
    console.warn('JSON parse failed:', error)
    return fallback
  }
}

export function validateClientData<T>(data: unknown, schema: ZodSchema<T>, fallback: T): T {
  const result = schema.safeParse(data)

  if (result.success) return result.data

  console.warn('Client validation failed:', result.error.flatten())
  return fallback
}
