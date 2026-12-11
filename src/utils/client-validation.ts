import { type ZodSchema } from 'zod'

export function validateClientData<T>(data: unknown, schema: ZodSchema<T>, fallback: T): T {
  const result = schema.safeParse(data)

  if (result.success) return result.data

  console.warn('Client validation failed:', result.error.flatten())
  return fallback
}
