import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import {
  BatchBySteamAppIdsResponseSchema,
  BatchBySteamAppIdsSchema,
  BatchSteamFullResultSchema,
} from '@/schemas/mobile'

describe('generated Steam batch response example', () => {
  it('documents the default full response with a game, system, and compatibility report', () => {
    const file = resolve(import.meta.dirname, '../../../public/api-docs/mobile-openapi.json')
    let example: unknown = JSON.parse(readFileSync(file, 'utf8'))
    for (const key of [
      'paths',
      '/games.batchBySteamAppIds',
      'get',
      'responses',
      '200',
      'content',
      'application/json',
      'examples',
      'success',
      'value',
      'result',
      'data',
      'json',
    ]) {
      example = z.record(z.string(), z.unknown()).parse(example)[key]
    }

    const serializedGame = BatchSteamFullResultSchema.shape.game.unwrap().extend({
      createdAt: z.coerce.date(),
    })
    const response = BatchBySteamAppIdsResponseSchema.extend({
      results: z.array(BatchSteamFullResultSchema.extend({ game: serializedGame })),
    }).parse(example)

    expect(BatchBySteamAppIdsSchema.parse({ steamAppIds: ['220'] }).minimal).toBe(false)
    expect(response.results).toHaveLength(1)
    expect(response.results[0].steamAppId).toBe('220')
    expect(response.results[0].game.system.key).toBe('microsoft_windows')
    expect(response.results[0].game.listings).toHaveLength(1)
    expect(response.totalFound).toBe(response.results.length)
  })
})

describe('generated mobile numeric input contracts', () => {
  const file = resolve(import.meta.dirname, '../../../public/api-docs/mobile-openapi.json')
  const schemas = z
    .object({ components: z.object({ schemas: z.record(z.string(), z.unknown()) }) })
    .parse(JSON.parse(readFileSync(file, 'utf8'))).components.schemas
  const limit = { type: 'integer', minimum: 1, maximum: 50, default: 20 }

  it.each([
    { name: 'GetGamesSchema', maxLimit: 50 },
    { name: 'GetMobileHandheldReportsSchema', maxLimit: 50 },
    { name: 'GetMobilePcReportsSchema', maxLimit: 50 },
    { name: 'GetNotificationsSchema', maxLimit: 50 },
  ])('documents nullable integer pages and bounded integer limits for $name', (schema) => {
    const properties = {
      page: {
        type: 'integer',
        minimum: 1,
        maximum: Number.MAX_SAFE_INTEGER,
        default: 1,
        nullable: true,
      },
      limit: { ...limit, maximum: schema.maxLimit },
    }
    expect(schemas[schema.name]).toMatchObject({ properties })
  })

  it('documents bounded integer preset list limits', () => {
    expect(schemas.GetPcPresetsSchema).toMatchObject({ properties: { limit } })
  })

  it('documents the device page', () => {
    expect(schemas.GetDevicesSchema).toMatchObject({
      properties: { page: { type: 'integer', minimum: 1, default: 1, nullable: true } },
    })
  })

  it('documents bounded integer device and emulator limits with their existing defaults', () => {
    expect(schemas.GetDevicesSchema).toMatchObject({
      properties: { limit: { type: 'integer', minimum: 1, maximum: 1000, default: 50 } },
    })
    expect(schemas.GetEmulatorsSchema).toMatchObject({
      properties: { limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 } },
    })
  })

  it.each(['CreatePcPresetSchema', 'UpdatePcPresetSchema'])(
    'documents integer memory sizes for %s',
    (name) => {
      expect(schemas[name]).toMatchObject({
        properties: { memorySize: { type: 'integer', minimum: 1, maximum: 256 } },
      })
    },
  )

  it.each(['MobileGetCpusSchema', 'MobileGetGpusSchema'])(
    'documents safe integer catalog fields without changing optionality or defaults for %s',
    (name) => {
      const schema = z
        .object({
          properties: z.record(z.string(), z.record(z.string(), z.unknown())),
          required: z.array(z.string()).optional(),
        })
        .parse(schemas[name])
      const integer = {
        type: 'integer',
        minimum: -Number.MAX_SAFE_INTEGER,
        maximum: Number.MAX_SAFE_INTEGER,
      }
      expect(schema.required).toBeUndefined()
      expect(schema.properties).toMatchObject({
        limit: { ...integer, minimum: 1, default: 20 },
        offset: { ...integer, default: 0 },
        page: { ...integer, minimum: 1 },
      })
      for (const field of ['limit', 'offset', 'page']) {
        expect(schema.properties[field]).not.toHaveProperty('exclusiveMinimum')
        expect(schema.properties[field]).not.toHaveProperty('exclusiveMaximum')
      }
    },
  )

  it.each(['MobilePcListingCpusSchema', 'MobilePcListingGpusSchema'])(
    'documents integer PC lookup limits with default50 and cap100 for %s',
    (name) => {
      expect(schemas[name]).toMatchObject({
        properties: { limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 } },
      })
    },
  )
})

describe('OpenAPI 3.0 schema rules', () => {
  const file = resolve(import.meta.dirname, '../../../public/api-docs/mobile-openapi.json')
  const text = readFileSync(file, 'utf8')

  it('never uses the null type, which OpenAPI 3.0 does not have', () => {
    expect(text).not.toMatch(/"type":\s*"null"/)
  })

  it('offers POST for a query whose list can be too long for an address', () => {
    const spec: unknown = JSON.parse(text)
    expect(spec).toHaveProperty(['paths', '/games.verdicts', 'post', 'requestBody'])
    expect(spec).not.toHaveProperty(['paths', '/games.byId', 'post'])
  })

  it('uses example ids that the API accepts as uuids', () => {
    expect(text).not.toContain('xxxxxxxx-')
    const ids = text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi) ?? []
    expect(ids.length).toBeGreaterThan(0)
    for (const id of ids) expect(z.uuid().safeParse(id).success, id).toBe(true)
  })

  it('leaves out propertyNames, which OpenAPI 3.0 does not have', () => {
    expect(text).not.toMatch(/"propertyNames":/)
  })

  it('lists a single allowed value as an enum, because OpenAPI 3.0 has no const', () => {
    expect(text).not.toMatch(/"const":/)
    expect(text).toMatch(/"enum":\s*\[\s*"DELETE"\s*\]/)
  })

  it('writes exclusive bounds as flags, because OpenAPI 3.0 does not allow numbers there', () => {
    expect(text).not.toMatch(/"exclusive(Minimum|Maximum)":\s*-?\d/)

    const { schemas } = z
      .object({ components: z.object({ schemas: z.record(z.string(), z.unknown()) }) })
      .parse(JSON.parse(text)).components
    expect(schemas.MobileCpuListResponseSchema).toMatchObject({
      properties: {
        pagination: { properties: { page: { minimum: 0, exclusiveMinimum: true } } },
      },
    })
  })

  it.each(['UpdateListingSchema', 'UpdatePcListingSchema'])(
    'documents that notes and answers can be null in %s',
    (name) => {
      const { schemas } = z
        .object({ components: z.object({ schemas: z.record(z.string(), z.unknown()) }) })
        .parse(JSON.parse(text)).components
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

describe('generated report integer input contracts', () => {
  const file = resolve(import.meta.dirname, '../../../public/api-docs/mobile-openapi.json')
  const schemas = z
    .object({ components: z.object({ schemas: z.record(z.string(), z.unknown()) }) })
    .parse(JSON.parse(readFileSync(file, 'utf8'))).components.schemas

  it('documents bounded integer performance filters while retaining string inputs', () => {
    expect(schemas.GetMobileHandheldReportsSchema).toMatchObject({
      properties: {
        performanceIds: {
          type: 'array',
          items: {
            anyOf: [
              { type: 'integer', minimum: -2_147_483_648, maximum: 2_147_483_647 },
              { type: 'string' },
            ],
          },
        },
      },
    })
  })

  it.each([
    'CreateHandheldReportSchema',
    'UpdateListingSchema',
    'CreatePcReportSchema',
    'UpdatePcListingSchema',
  ])('documents persisted performance ID bounds for %s', (name) => {
    expect(schemas[name]).toMatchObject({
      properties: {
        performanceId: { type: 'integer', minimum: -2_147_483_648, maximum: 2_147_483_647 },
      },
    })
  })

  it('documents bounded integer memory while keeping PC update fields optional', () => {
    expect(schemas.UpdatePcListingSchema).toMatchObject({
      properties: { memorySize: { type: 'integer', minimum: 1, maximum: 256 } },
      required: ['id'],
    })
  })

  it.each(['CreatePcReportSchema', 'UpdatePcListingSchema'])(
    'documents inclusive memory bounds for %s without an invalid numeric exclusive bound',
    (name) => {
      const schema = z
        .object({ properties: z.object({ memorySize: z.record(z.string(), z.unknown()) }) })
        .parse(schemas[name])
      expect(schema.properties.memorySize).toMatchObject({
        type: 'integer',
        minimum: 1,
        maximum: 256,
      })
      expect(schema.properties.memorySize).not.toHaveProperty('exclusiveMinimum')
      expect(schema.properties.memorySize).not.toHaveProperty('exclusiveMaximum')
    },
  )
})

describe('SuperJSON wrapping in the generated document', () => {
  const file = resolve(import.meta.dirname, '../../../public/api-docs/mobile-openapi.json')
  const wrapped = z.object({ json: z.unknown() })
  const operation = z.object({
    requestBody: z
      .object({ content: z.object({ 'application/json': z.object({ example: wrapped }) }) })
      .optional(),
    responses: z.object({
      '200': z.object({
        content: z.object({
          'application/json': z.object({
            examples: z.object({
              success: z.object({ value: z.object({ result: z.object({ data: wrapped }) }) }),
            }),
          }),
        }),
      }),
    }),
  })

  it('wraps every request body and every response the way the API does', () => {
    const { paths } = z
      .object({ paths: z.record(z.string(), z.record(z.string(), z.unknown())) })
      .parse(JSON.parse(readFileSync(file, 'utf8')))
    const operations = Object.values(paths).flatMap((methods) => Object.values(methods))

    expect(operations.length).toBeGreaterThan(100)
    for (const each of operations) expect(operation.safeParse(each).error).toBeUndefined()
  })
})

describe('generated notification endpoints', () => {
  const file = resolve(import.meta.dirname, '../../../public/api-docs/mobile-openapi.json')
  const document: unknown = JSON.parse(readFileSync(file, 'utf8'))

  it('includes the required notification ID in the mark-as-read example', () => {
    expect(document).toHaveProperty(
      [
        'paths',
        '/notifications.markAsRead',
        'post',
        'requestBody',
        'content',
        'application/json',
        'example',
        'json',
        'notificationId',
      ],
      '00000000-0000-4000-8000-000000000001',
    )
  })

  it('describes the paginated notification list', () => {
    expect(document).toHaveProperty(
      ['paths', '/notifications.get', 'get', 'description'],
      'Get notifications with pagination',
    )
  })
})

it('marks an input with several kinds as required', () => {
  const file = resolve(import.meta.dirname, '../../../public/api-docs/mobile-openapi.json')
  const document: unknown = JSON.parse(readFileSync(file, 'utf8'))
  expect(document).toMatchObject({
    paths: {
      '/githubReleases.get': { get: { parameters: [{ name: 'input', required: true }] } },
    },
  })
})
