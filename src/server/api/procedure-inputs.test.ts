import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { appRouter } from './root'

function inputSchemas(procedure: unknown): z.ZodType[] {
  if (typeof procedure !== 'function' || !('_def' in procedure)) return []
  return z.object({ inputs: z.array(z.instanceof(z.ZodType)) }).parse(procedure._def).inputs
}

function losesDefaults(schema: z.ZodType): boolean {
  const omitted = schema.safeParse(undefined)
  const empty = schema.safeParse({})
  if (!omitted.success || !empty.success) return false
  const hasDefaults = Object.keys(Object(empty.data)).length > 0
  return hasDefaults && JSON.stringify(omitted.data) !== JSON.stringify(empty.data)
}

describe('procedure inputs', () => {
  it('apply the same defaults whether the input is omitted or empty', () => {
    const procedures = Object.entries(appRouter._def.procedures)
    const inconsistent = procedures
      .filter(([, procedure]) => inputSchemas(procedure).some(losesDefaults))
      .map(([path]) => path)

    expect(procedures.length).toBeGreaterThan(0)
    expect(inconsistent).toEqual([])
  })
})
