import * as z from 'zod'

export function validateClientData<T>(data: unknown, schema: z.ZodType<T>, fallback: T): T {
  const result = schema.safeParse(data)

  if (result.success) return result.data

  console.warn('Client validation failed:', z.flattenError(result.error))
  return fallback
}
