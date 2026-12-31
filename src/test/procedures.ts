import { callTRPCProcedure } from '@trpc/server'
import * as z from 'zod'
import { appRouter } from '@/server/api/root'

type JsonSchema = z.core.JSONSchema.JSONSchema

const DefinitionSchema = z.object({
  type: z.enum(['query', 'mutation']),
  inputs: z.array(z.instanceof(z.ZodType)),
})

/** Every procedure of the website and, under "mobile.", of the app. */
export const PROCEDURES = Object.entries(appRouter._def.procedures).map(([path, procedure]) => ({
  path,
  ...DefinitionSchema.parse('_def' in procedure ? procedure._def : undefined),
}))

export type Procedure = (typeof PROCEDURES)[number]
type Context = Parameters<typeof appRouter.createCaller>[0]

export function callProcedure({ path, type }: Procedure, ctx: Context, input: unknown) {
  return callTRPCProcedure({
    router: appRouter,
    path,
    type,
    ctx,
    getRawInput: async () => input,
    signal: undefined,
    batchIndex: 0,
  })
}

/** The object schemas an input accepts: one, or one per variant of a union. */
export function objectVariants(schema: JsonSchema): JsonSchema[] {
  const variants = schema.anyOf ?? schema.oneOf
  if (variants) return variants.flatMap(objectVariants)
  return schema.type === 'object' ? [schema] : []
}

export function toInputJsonSchema(schema: z.ZodType): JsonSchema {
  return z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' })
}

export const SAMPLE_ID = '00000000-0000-4000-8000-000000000000'

const SAMPLE_BY_FORMAT: Record<string, string> = {
  uuid: SAMPLE_ID,
  email: 'someone@example.invalid',
  uri: 'https://example.invalid',
  'date-time': '2026-01-01T00:00:00.000Z',
}

/** The smallest value a schema accepts: required fields only. */
export function sampleOf(schema: JsonSchema | boolean): unknown {
  if (typeof schema === 'boolean') return undefined
  if (schema.const !== undefined) return schema.const
  if (schema.enum) return schema.enum[0]
  const variant = (schema.anyOf ?? schema.oneOf)?.[0]
  if (variant) return sampleOf(variant)

  switch (schema.type) {
    case 'object':
      return Object.fromEntries(
        (schema.required ?? []).map((name) => [name, sampleOf(schema.properties?.[name] ?? true)]),
      )
    case 'array':
      return Array.from({ length: schema.minItems ?? 0 }, () =>
        sampleOf(Array.isArray(schema.items) ? true : (schema.items ?? true)),
      )
    case 'string':
      return SAMPLE_BY_FORMAT[schema.format ?? ''] ?? 'x'.repeat(schema.minLength ?? 1)
    case 'integer':
    case 'number':
      return Math.max(1, schema.minimum ?? 1)
    case 'boolean':
      return true
    default:
      return undefined
  }
}

/** Required values that sampleOf cannot derive from the schema. */
const SAMPLE_FIELDS: Record<string, Record<string, unknown>> = {
  'customFieldConfigs.save': { expectedRevision: 'a'.repeat(64) },
  'entitlements.claimPlayOrder': { orderId: 'GPA.0000-0000-0000-00000' },
  'listings.voteComment': { value: true },
  'mobile.catalog.getDeviceCompatibility': { deviceId: SAMPLE_ID },
  'mobile.listings.voteComment': { value: true },
  'mobile.pcListings.voteComment': { value: true },
  'pcListings.voteComment': { value: true },
}

/** The smallest input a procedure accepts. */
export function sampleInput({ path, inputs: [schema] }: Procedure): unknown {
  if (!schema) return undefined
  const sample = sampleOf(toInputJsonSchema(schema))
  const fields = SAMPLE_FIELDS[path]
  return fields ? { ...Object(sample), ...fields } : sample
}
