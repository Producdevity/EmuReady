import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { BatchBySteamAppIdsResponseSchema, BatchSteamFullResultSchema } from '@/schemas/mobile'

const text = readFileSync(
  resolve(import.meta.dirname, '../../../public/api-docs/mobile-openapi.json'),
  'utf8',
)
const WrappedSchema = z.object({ json: z.unknown() })
const OperationSchema = z.object({
  requestBody: z
    .object({ content: z.object({ 'application/json': z.object({ example: WrappedSchema }) }) })
    .optional(),
  responses: z.object({
    '200': z.object({
      content: z.object({
        'application/json': z.object({
          examples: z.object({
            success: z.object({ value: z.object({ result: z.object({ data: WrappedSchema }) }) }),
          }),
        }),
      }),
    }),
  }),
})
const document = z
  .object({
    paths: z.record(z.string(), z.record(z.string(), z.unknown())),
    components: z.object({ schemas: z.record(z.string(), z.unknown()) }),
  })
  .parse(JSON.parse(text))
const { schemas } = document.components

function wholeNumber(minimum: number, maximum: number) {
  return { type: 'integer', minimum, maximum }
}

describe('operations of the generated document', () => {
  it('wraps every request body and every response the way the API does', () => {
    const operations = Object.values(document.paths).flatMap((methods) => Object.values(methods))

    expect(operations.length).toBeGreaterThan(100)
    for (const each of operations) expect(OperationSchema.safeParse(each).error).toBeUndefined()
  })

  it('shows a Steam batch answer that the API could give', () => {
    const operation = OperationSchema.parse(document.paths['/games.batchBySteamAppIds'].get)
    const example =
      operation.responses['200'].content['application/json'].examples.success.value.result.data.json
    const game = BatchSteamFullResultSchema.shape.game.unwrap().extend({
      createdAt: z.coerce.date(),
    })
    const response = BatchBySteamAppIdsResponseSchema.extend({
      results: z.array(BatchSteamFullResultSchema.extend({ game })),
    }).parse(example)

    expect(response.results).toHaveLength(1)
    expect(response.results[0].game.listings).toHaveLength(1)
    expect(response.totalFound).toBe(1)
  })

  it('offers POST for a query whose list can be too long for an address', () => {
    expect(document.paths['/games.verdicts']).toHaveProperty(['post', 'requestBody'])
    expect(document.paths['/games.byId']).not.toHaveProperty('post')
  })

  it('includes the required notification ID in the mark-as-read example', () => {
    const operation = OperationSchema.parse(document.paths['/notifications.markAsRead'].post)

    expect(operation.requestBody?.content['application/json'].example.json).toEqual({
      notificationId: '00000000-0000-4000-8000-000000000001',
    })
  })

  it('marks an input with several kinds as required', () => {
    expect(document.paths['/githubReleases.get'].get).toMatchObject({
      parameters: [{ name: 'input', required: true }],
    })
  })
})

describe('number inputs of the generated document', () => {
  const storedId = wholeNumber(-2_147_483_648, 2_147_483_647)
  const memorySize = wholeNumber(1, 256)
  const nullablePage = {
    ...wholeNumber(1, Number.MAX_SAFE_INTEGER),
    default: 1,
    nullable: true,
  }

  it.each([
    {
      name: 'GetGamesSchema',
      properties: { page: nullablePage, limit: { ...wholeNumber(1, 50), default: 20 } },
    },
    {
      name: 'GetMobileHandheldReportsSchema',
      properties: { performanceIds: { items: { anyOf: [storedId, { type: 'string' }] } } },
    },
    { name: 'CreatePcReportSchema', properties: { performanceId: storedId, memorySize } },
    { name: 'UpdatePcListingSchema', properties: { performanceId: storedId, memorySize } },
  ])('have the type and bounds of the API in $name', ({ name, properties }) => {
    expect(schemas[name]).toMatchObject({ properties })
  })

  it('are optional in a partial edit', () => {
    expect(schemas.UpdatePcListingSchema).toMatchObject({ required: ['id'] })
  })
})

describe('OpenAPI 3.0 schema rules', () => {
  it.each([
    { rule: 'has no null type', pattern: /"type":\s*"null"/ },
    { rule: 'has no propertyNames', pattern: /"propertyNames":/ },
    { rule: 'has no const', pattern: /"const":/ },
    { rule: 'has no numbers as exclusive bounds', pattern: /"exclusive(Minimum|Maximum)":\s*-?\d/ },
  ])('$rule', ({ pattern }) => {
    expect(text).not.toMatch(pattern)
  })

  it('lists a single allowed value as an enum', () => {
    expect(text).toMatch(/"enum":\s*\[\s*"DELETE"\s*\]/)
  })

  it('writes exclusive bounds as flags', () => {
    expect(schemas.MobileCpuListResponseSchema).toMatchObject({
      properties: {
        pagination: { properties: { page: { minimum: 0, exclusiveMinimum: true } } },
      },
    })
  })

  it('uses example ids that the API accepts as uuids', () => {
    expect(text).not.toContain('xxxxxxxx-')
    const ids = text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi) ?? []
    expect(ids.length).toBeGreaterThan(0)
    for (const id of ids) expect(z.uuid().safeParse(id).success, id).toBe(true)
  })

  it.each(['UpdateListingSchema', 'UpdatePcListingSchema'])(
    'documents that notes and answers can be null in %s',
    (name) => {
      expect(schemas[name]).toMatchObject({
        properties: {
          notes: { type: 'string', maxLength: 5000, nullable: true },
          customFieldValues: {
            items: {
              properties: {
                value: {
                  allOf: [{ anyOf: expect.arrayContaining([{ type: 'string', nullable: true }]) }],
                },
              },
            },
          },
        },
      })
    },
  )
})
