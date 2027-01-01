#!/usr/bin/env tsx

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import * as z from 'zod'
import { AddedIgdbGameSchema } from '@/features/games/catalog/shared/igdb-game.schemas'
import { GitHubReleaseResultSchema } from '@/features/github-releases/shared/github-release.schemas'
import {
  HandheldFilterCountsSchema,
  PcFilterCountsSchema,
} from '@/features/reports/list/shared/report-filter-counts.schemas'
import { DriverResultsSchema } from '@/features/reports/verdicts/shared/report-verdict.schemas'
import {
  FollowListSchema,
  OwnFriendRequestsOutputSchema,
  OwnFriendsOutputSchema,
  ReportFeedOutputSchema,
  SocialProfileSchema,
} from '@/features/social/shared/social.schemas'
import { paginate } from '@/server/utils/pagination'
import { ApprovalStatus, PcOs } from '@orm'
import { getMobileApiSchema } from './mobile-schema-registry'
import type { BatchBySteamAppIdsResponse } from '@/schemas/mobile'

interface SwaggerEndpoint {
  path: string
  method: 'get' | 'post' | 'put' | 'delete'
  summary: string
  description?: string
  tags: string[]
  parameters?: unknown[]
  requestBody?: unknown
  longInputBody?: unknown
  responses: Record<string, unknown>
  security?: unknown[]
}

type Operation = Pick<
  SwaggerEndpoint,
  'summary' | 'description' | 'tags' | 'parameters' | 'requestBody' | 'responses' | 'security'
>
type PathOperations = Partial<Record<SwaggerEndpoint['method'], Operation>>

interface SchemaReference {
  name: string
  module: string
}

interface RouterInfo {
  router: string
  procedures: {
    name: string
    type: 'query' | 'mutation'
    input?: SchemaReference
    output?: SchemaReference
    auth: 'public' | 'protected'
    description?: string
  }[]
}

function createGenericResponse(routerName: string, procedureName: string): unknown {
  return {
    message: `Response from ${routerName}.${procedureName}`,
    data: getBaseItemStructure(routerName),
  }
}

function getResponseExampleOverride(outputSchemaName: string | undefined): unknown {
  if (outputSchemaName === 'GitHubReleaseResultSchema')
    return GitHubReleaseResultSchema.parse({
      kind: 'page',
      checkedAt: '2026-01-01T00:00:00Z',
      more: false,
      releases: [],
    })
  if (outputSchemaName === 'DriverResultsSchema')
    return DriverResultsSchema.parse([
      {
        fileId: 'KIMCHI Turnip|||Turnip_R8.zip',
        people: 3,
        counts: { 1: 2, 2: 1, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0 },
      },
    ])
  if (outputSchemaName === 'AddedIgdbGameSchema')
    return AddedIgdbGameSchema.parse({
      created: true,
      game: {
        id: SAMPLE_UUID,
        title: 'Metroid Prime: Hunters',
        normalizedTitle: 'metroid prime: hunters',
        systemId: '00000000-0000-4000-8000-000000000002',
        imageUrl: null,
        boxartUrl: null,
        bannerUrl: null,
        tgdbGameId: null,
        metadata: { igdbId: 1234 },
        isErotic: false,
        ageRating: null,
        status: ApprovalStatus.PENDING,
        createdAt: new Date('2026-01-31T12:00:00.000Z'),
        system: {
          id: '00000000-0000-4000-8000-000000000002',
          name: 'Nintendo DS',
          key: 'nintendo_ds',
        },
        _count: { listings: 0, pcListings: 0 },
      },
    })
  const ratings = [3, 1, 0, 0, 0, 0, 0, 0]
  const byId = { [SAMPLE_UUID]: ratings }
  if (outputSchemaName === 'HandheldFilterCountsSchema')
    return HandheldFilterCountsSchema.parse({
      systems: byId,
      emulators: byId,
      devices: byId,
      socs: byId,
    })
  if (outputSchemaName === 'PcFilterCountsSchema')
    return PcFilterCountsSchema.parse({
      systems: byId,
      emulators: byId,
      cpus: byId,
      gpus: byId,
      os: { [PcOs.LINUX]: ratings },
    })
  if (outputSchemaName === 'SocialProfileSchema')
    return SocialProfileSchema.parse({
      canFollow: true,
      canSendFriendRequest: true,
      followersVisible: true,
      followingVisible: false,
      followersCount: 1,
      followingCount: null,
      isFollowing: false,
      friendStatus: { status: 'none' },
    })
  const user = { id: SAMPLE_UUID, name: 'Sam', profileImage: null }
  const pagination = paginate({ total: 1, page: 1, limit: 10 })
  if (outputSchemaName === 'FollowListSchema')
    return FollowListSchema.parse({
      visibility: 'visible',
      items: [{ ...user, isFollowing: false, canFollow: true }],
      pagination,
    })
  if (outputSchemaName === 'OwnFriendsOutputSchema')
    return OwnFriendsOutputSchema.parse({ items: [user], pagination })
  if (outputSchemaName === 'OwnFriendRequestsOutputSchema')
    return OwnFriendRequestsOutputSchema.parse({
      items: [
        { id: '00000000-0000-4000-8000-000000000002', createdAt: new Date('2026-01-31'), user },
      ],
      pagination,
    })
  if (outputSchemaName === 'ReportFeedOutputSchema')
    return ReportFeedOutputSchema.parse({
      items: [],
      pagination: paginate({ total: 0, page: 1, limit: 10 }),
    })
  if (outputSchemaName !== 'BatchBySteamAppIdsResponseSchema') return null

  const gameId = '00000000-0000-4000-8000-000000000001'
  const systemId = '00000000-0000-4000-8000-000000000002'
  const deviceId = '00000000-0000-4000-8000-000000000003'
  const emulatorId = '00000000-0000-4000-8000-000000000004'

  return {
    success: true,
    results: [
      {
        steamAppId: '220',
        matchStrategy: 'metadata',
        game: {
          id: gameId,
          title: 'Half-Life 2',
          systemId,
          imageUrl: null,
          boxartUrl: null,
          bannerUrl: null,
          tgdbGameId: null,
          metadata: { steamAppId: '220' },
          isErotic: false,
          status: ApprovalStatus.APPROVED,
          createdAt: new Date('2025-01-01T00:00:00.000Z'),
          system: { id: systemId, name: 'Microsoft Windows', key: 'microsoft_windows' },
          _count: { listings: 1 },
          listings: [
            {
              id: '00000000-0000-4000-8000-000000000005',
              gameId,
              deviceId,
              emulatorId,
              performanceId: 1,
              notes: 'Runs well',
              upvoteCount: 4,
              downvoteCount: 1,
              voteCount: 5,
              successRate: 0.8,
              device: { id: deviceId, modelName: 'Steam Deck', soc: null },
              emulator: { id: emulatorId, name: 'GameNative', logo: null },
              performance: { id: 1, label: 'Perfect', rank: 1, description: null },
              customFieldValues: [],
            },
          ],
        },
      },
    ],
    totalRequested: 1,
    totalFound: 1,
    totalNotFound: 0,
  } satisfies BatchBySteamAppIdsResponse
}

function getBaseItemStructure(routerName: string): Record<string, unknown> {
  const structures: Record<string, Record<string, unknown>> = {
    games: {
      id: 'uuid-game',
      title: 'Super Mario Bros',
      systemId: 'uuid-system',
      imageUrl: 'https://example.com/game.jpg',
      status: 'APPROVED',
    },
    listings: {
      id: 'uuid-listing',
      gameId: 'uuid-game',
      deviceId: 'uuid-device',
      emulatorId: 'uuid-emulator',
      performanceId: 1,
      notes: 'Runs perfectly at 60fps',
      status: 'APPROVED',
    },
    devices: {
      id: 'uuid-device',
      brandId: 'uuid-brand',
      modelName: 'Steam Deck',
      socId: 'uuid-soc',
    },
    emulators: {
      id: 'uuid-emulator',
      name: 'RetroArch',
      logo: 'retroarch.png',
    },
    auth: {
      id: 'uuid-user',
      email: 'user@example.com',
      name: 'John Doe',
    },
    notifications: {
      id: 'uuid-notification',
      type: 'LISTING_APPROVED',
      message: 'Your Handheld Report has been approved',
      isRead: false,
      createdAt: '2025-07-12T10:00:00Z',
    },
  }

  return structures[routerName] || { id: 'uuid-generic', name: 'Generic Item' }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

type DefinitionRef = {
  ref: string
  value: unknown
}

function decodeJsonPointerSegment(segment: string): string {
  return segment.replace(/~1/g, '/').replace(/~0/g, '~')
}

function resolveDefinitionRef(
  ref: unknown,
  definitions: Record<string, unknown>,
): DefinitionRef | null {
  if (typeof ref !== 'string') return null
  if (!ref.startsWith('#/definitions/')) return null

  let current: unknown = definitions
  const segments = ref
    .slice('#/definitions/'.length)
    .split('/')
    .map((segment) => decodeJsonPointerSegment(segment))

  for (const segment of segments) {
    if (Array.isArray(current)) {
      const index = Number(segment)
      if (!Number.isInteger(index)) return null
      current = current[index]
      continue
    }

    if (!isRecord(current)) return null
    current = current[segment]
  }

  return { ref, value: current }
}

function cloneJsonSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const cloned: unknown = JSON.parse(JSON.stringify(schema))
  return isRecord(cloned) ? cloned : {}
}

function resolveDefinitionRefs(
  value: unknown,
  definitions: Record<string, unknown>,
  seenRefs = new Set<string>(),
): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => resolveDefinitionRefs(item, definitions, seenRefs))
  }

  if (!isRecord(value)) return value

  const definitionRef = resolveDefinitionRef(value.$ref, definitions)
  if (definitionRef) {
    if (seenRefs.has(definitionRef.ref)) return {}

    const nextSeenRefs = new Set(seenRefs)
    nextSeenRefs.add(definitionRef.ref)

    const resolvedDefinition = resolveDefinitionRefs(definitionRef.value, definitions, nextSeenRefs)
    const siblingEntries = Object.entries(value).filter(
      ([key]) => key !== '$ref' && key !== '$schema' && key !== 'definitions',
    )

    if (isRecord(resolvedDefinition)) {
      return resolveDefinitionRefs(
        {
          ...resolvedDefinition,
          ...Object.fromEntries(siblingEntries),
        },
        definitions,
        nextSeenRefs,
      )
    }

    return resolvedDefinition
  }

  const resolved: Record<string, unknown> = {}

  for (const [key, childValue] of Object.entries(value)) {
    if (key === '$schema' || key === 'definitions') continue
    resolved[key] = resolveDefinitionRefs(childValue, definitions, seenRefs)
  }

  return resolved
}

function resolveReferencedSchema(jsonSchema: Record<string, unknown>): Record<string, unknown> {
  if (!isRecord(jsonSchema.definitions)) return jsonSchema

  const resolved = resolveDefinitionRefs(jsonSchema, jsonSchema.definitions)

  return isRecord(resolved) ? resolved : {}
}

const SAMPLE_UUID = '00000000-0000-4000-8000-000000000001'

function generateScalarExample(propName: string, schema: Record<string, unknown>): unknown {
  if (schema.const !== undefined) return schema.const
  if (Array.isArray(schema.enum)) return schema.enum[0]

  const format = schema.format

  switch (schema.type) {
    case 'string':
      if (format === 'uuid') return SAMPLE_UUID
      if (format === 'date-time') return '2026-01-31T12:00:00.000Z'
      if (propName.toLowerCase().includes('search')) return 'mario'
      return 'example'
    case 'number':
    case 'integer':
      if (propName === 'limit') return 10
      if (propName === 'page') return 1
      return schema.default ?? 1
    case 'boolean':
      return schema.default ?? false
    default:
      return schema.default
  }
}

function firstUnionOption(schema: Record<string, unknown>): Record<string, unknown> {
  const options = Array.isArray(schema.anyOf) ? schema.anyOf.filter(isRecord) : []
  return options.find((option) => option.type !== 'null' && !option.not) ?? schema
}

function isNonEmptyRecord(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && Object.keys(value).length > 0
}

function generateArrayExample(items: unknown): unknown[] {
  if (!isRecord(items)) return []

  switch (items.type) {
    case 'string':
      return items.format === 'uuid'
        ? ['00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000012']
        : ['example1', 'example2']
    case 'number':
    case 'integer':
      return [1, 2]
    case 'object': {
      const nestedExample = generateExampleFromSchema(items)
      return isNonEmptyRecord(nestedExample) ? [nestedExample] : []
    }
    default:
      return []
  }
}

function generateExampleFromSchema(jsonSchema: Record<string, unknown>): unknown {
  const resolvedSchema = resolveReferencedSchema(jsonSchema)
  const schemaType = resolvedSchema.type

  if (schemaType === 'array') {
    const items = resolvedSchema.items
    return isRecord(items) ? [generateExampleFromSchema(items)] : []
  }

  if (schemaType && schemaType !== 'object' && !resolvedSchema.properties) {
    return generateScalarExample('', resolvedSchema)
  }

  const example: Record<string, unknown> = {}

  const { properties, required } = resolvedSchema

  if (!isRecord(properties)) return {}

  for (const [propName, declaredSchema] of Object.entries(properties)) {
    if (!isRecord(declaredSchema)) continue

    const isRequired = Array.isArray(required) && required.includes(propName)
    const propSchema = isRequired ? firstUnionOption(declaredSchema) : declaredSchema

    if (isRequired && Array.isArray(propSchema.type) && propSchema.type.includes('null')) {
      example[propName] = null
      continue
    }

    if (isRequired || ['search', 'limit', 'page'].includes(propName)) {
      switch (propSchema.type) {
        case 'string':
        case 'number':
        case 'integer':
        case 'boolean':
          example[propName] = generateScalarExample(propName, propSchema)
          break
        case 'array':
          example[propName] = generateArrayExample(propSchema.items)
          break
        case 'object': {
          const nestedExample = generateExampleFromSchema(propSchema)
          if (isNonEmptyRecord(nestedExample)) example[propName] = nestedExample
          break
        }
        default:
          if (propSchema.default !== undefined) {
            example[propName] = propSchema.default
          }
      }
    }
  }

  return example
}

const DOCUMENTED_PROCEDURES = [
  'mobilePublicProcedure',
  'mobileProtectedProcedure',
  'mobileCreateListingProcedure',
]

function extractRouterInfo(filePath: string): RouterInfo | null {
  try {
    const content = readFileSync(filePath, 'utf-8')
    const routerName = filePath.split('/').pop()?.replace('.ts', '') || 'unknown'

    const procedures: RouterInfo['procedures'] = []
    const importedFrom = schemaImports(content)
    const schemaReference = (name: string | undefined): SchemaReference | undefined =>
      name ? { name, module: importedFrom.get(name) ?? '' } : undefined

    // Extract explicit tRPC procedure chains. The docs generator only trusts schemas declared
    // in .input(...) and .output(...); response examples for uncontracted procedures stay generic.
    const procedureRegex = new RegExp(
      `(\\w+):\\s*(${DOCUMENTED_PROCEDURES.join('|')})([\\s\\S]*?)\\.(query|mutation)\\s*\\(`,
      'g',
    )
    let match

    const nestedRouterPattern = /(\w+):\s*createMobileTRPCRouter\s*\(/g
    const nestedRouters: { name: string; startIndex: number; endIndex: number }[] = []
    let nestedMatch

    while ((nestedMatch = nestedRouterPattern.exec(content)) !== null) {
      const startIndex = nestedMatch.index
      let braceCount = 0
      let foundStart = false
      let endIndex = -1

      for (let i = startIndex; i < content.length; i++) {
        if (content[i] === '(' && !foundStart) {
          foundStart = true
        } else if (foundStart && content[i] === '{') {
          braceCount++
        } else if (foundStart && content[i] === '}') {
          braceCount--
          if (braceCount === 0) {
            for (let j = i; j < content.length && j < i + 10; j++) {
              if (content[j] === ')') {
                endIndex = j
                break
              }
            }
            if (endIndex !== -1) break
          }
        }
      }

      if (endIndex !== -1) {
        nestedRouters.push({
          name: nestedMatch[1],
          startIndex,
          endIndex,
        })
      }
    }

    while ((match = procedureRegex.exec(content)) !== null) {
      const [, name, authType, procedureChain, type] = match
      const inputSchema = procedureChain.match(/\.input\((\w+)\)/)?.[1]
      const outputSchema = procedureChain.match(/\.output\((\w+)\)/)?.[1]

      let isInNestedRouter = false
      for (const nested of nestedRouters) {
        if (match.index > nested.startIndex && match.index < nested.endIndex) {
          isInNestedRouter = true
          break
        }
      }

      if (isInNestedRouter) continue

      const description = extractAdjacentJsDoc(content, match.index)

      procedures.push({
        name,
        type: type === 'mutation' ? 'mutation' : 'query',
        input: schemaReference(inputSchema),
        output: schemaReference(outputSchema),
        auth: authType === 'mobilePublicProcedure' ? 'public' : 'protected',
        description,
      })
    }

    return {
      router: routerName,
      procedures,
    }
  } catch {
    console.error(`Error parsing ${filePath}`)
    return null
  }
}

function schemaImports(content: string): Map<string, string> {
  const modules = new Map<string, string>()
  for (const match of content.matchAll(/import\s*\{([^}]+)\}\s*from\s*'([^']+)'/g)) {
    for (const name of (match[1] ?? '').split(',')) {
      const trimmed = name.replace(/^\s*type\s+/, '').trim()
      if (trimmed) modules.set(trimmed, match[2] ?? '')
    }
  }
  return modules
}

function extractAdjacentJsDoc(content: string, procedureIndex: number): string | undefined {
  const beforeProcedure = content.substring(0, procedureIndex)
  const commentEnd = beforeProcedure.lastIndexOf('*/')
  if (commentEnd === -1) return undefined

  const trailingContent = beforeProcedure.slice(commentEnd + 2)
  if (trailingContent.trim() !== '') return undefined

  const commentStart = beforeProcedure.lastIndexOf('/**', commentEnd)
  if (commentStart === -1) return undefined

  const description = beforeProcedure
    .slice(commentStart, commentEnd + 2)
    .replace(/\/\*\*|\*\//g, '')
    .replace(/^\s*\*\s?/gm, '')
    .trim()
    .replace(/\n\s*\n/g, '\n')
    .replace(/\n/g, ' ')

  if (description.toLowerCase().includes('nested router')) return undefined

  return description
}

function convertJsonSchemaToOpenApi30(schema: Record<string, unknown>): Record<string, unknown> {
  const cloned = cloneJsonSchema(schema)
  const definitions = isRecord(cloned.definitions) ? cloned.definitions : {}
  const resolved = resolveDefinitionRefs(cloned, definitions)
  const converted = isRecord(resolved) ? resolved : {}

  delete converted.$schema
  delete converted.definitions

  function processSchema(obj: Record<string, unknown>): void {
    foldNullBranch(obj)
    replaceConst(obj)
    delete obj.propertyNames
    convertExclusiveBound(obj, 'minimum', 'exclusiveMinimum')
    convertExclusiveBound(obj, 'maximum', 'exclusiveMaximum')

    if (Array.isArray(obj.type) && obj.type.includes('null')) {
      const types: unknown[] = obj.type.filter((type) => type !== 'null')
      if (types.length === 1) {
        obj.type = types[0]
      } else {
        obj.oneOf = types.map((type) => ({ type }))
        delete obj.type
      }
      obj.nullable = true
    }

    for (const [key, value] of Object.entries(obj)) {
      if (Array.isArray(value)) {
        if (key === 'allOf' || key === 'anyOf' || key === 'oneOf') {
          value.filter(isRecord).forEach(processSchema)
        }
      } else if (isRecord(value)) {
        if (key === 'properties') Object.values(value).filter(isRecord).forEach(processSchema)
        else if (key !== 'definitions') processSchema(value)
      }
    }
  }

  processSchema(converted)
  return converted
}

// OpenAPI 3.0 has no null type: a union allows null through `nullable` on one of its typed branches.
function foldNullBranch(schema: Record<string, unknown>): void {
  if (!Array.isArray(schema.anyOf)) return

  const isNull = (branch: unknown) => isRecord(branch) && branch.type === 'null'
  const branches = schema.anyOf.filter((branch) => !isNull(branch))
  if (branches.length === schema.anyOf.length) return

  const typed = branches.find((branch) => isRecord(branch) && typeof branch.type === 'string')
  if (!isRecord(typed)) throw new Error('A nullable union needs a branch with a type')
  typed.nullable = true

  if (branches.length > 1) {
    schema.anyOf = branches
    return
  }
  delete schema.anyOf
  Object.assign(schema, { ...typed, ...schema })
}

// OpenAPI 3.0 has no const either: a single allowed value is an enum with one entry.
function replaceConst(schema: Record<string, unknown>): void {
  if (!('const' in schema)) return
  schema.enum = [schema.const]
  delete schema.const
}

// In OpenAPI 3.0 an exclusive bound is a flag on `minimum` or `maximum`, not a number of its own.
function convertExclusiveBound(
  schema: Record<string, unknown>,
  inclusiveKey: 'minimum' | 'maximum',
  exclusiveKey: 'exclusiveMinimum' | 'exclusiveMaximum',
): void {
  const exclusive = schema[exclusiveKey]
  if (typeof exclusive !== 'number') return
  if (inclusiveKey in schema) {
    throw new Error(`A number needs either ${inclusiveKey} or ${exclusiveKey}`)
  }

  schema[inclusiveKey] = exclusive
  schema[exclusiveKey] = true
}

// Dates travel as ISO strings over JSON, but Zod has no JSON Schema form for z.date().
function describeDateAsString(ctx: { zodSchema: unknown; jsonSchema: Record<string, unknown> }) {
  if (!(ctx.zodSchema instanceof z.ZodDate)) return
  ctx.jsonSchema.type = 'string'
  ctx.jsonSchema.format = 'date-time'
}

function toJsonSchema(schema: z.ZodType, schemaName: string): Record<string, unknown> {
  const { definitions, ...root } = z.toJSONSchema(schema, {
    target: 'draft-07',
    io: 'input',
    unrepresentable: 'any',
    override: describeDateAsString,
  })
  // Zod's own definitions (recursive schemas) are referenced from the root, so they stay beside it.
  return {
    $ref: `#/definitions/${schemaName}`,
    definitions: { ...(isRecord(definitions) ? definitions : {}), [schemaName]: root },
  }
}

/**
 * Component names follow the schema's export name. When two modules export different schemas
 * under one name, the later one is prefixed with its module name.
 */
function componentName(
  components: Map<string, z.ZodType>,
  reference: SchemaReference,
  schema: z.ZodType,
): string {
  const existing = components.get(reference.name)
  if (!existing || existing === schema) return reference.name
  const moduleName = (reference.module.split('/').pop() ?? '').split(/[-.]/)[0] ?? ''
  return `${moduleName.charAt(0).toUpperCase()}${moduleName.slice(1)}${reference.name}`
}

function addComponentSchema(
  schemas: Record<string, unknown>,
  components: Map<string, z.ZodType>,
  schemaName: string,
  schema: z.ZodType,
): Record<string, unknown> {
  const jsonSchema = toJsonSchema(schema, schemaName)
  components.set(schemaName, schema)
  schemas[schemaName] = convertJsonSchemaToOpenApi30(jsonSchema)
  return jsonSchema
}

function inSuperJson(schema: Record<string, unknown>) {
  return { type: 'object', properties: { json: schema }, required: ['json'] }
}

function superJsonBody(schemaName: string, example: unknown, description: string) {
  return {
    required: true,
    content: {
      'application/json': {
        schema: inSuperJson({ $ref: `#/components/schemas/${schemaName}` }),
        example: { json: example },
      },
    },
    description,
  }
}

function superJsonResponseSchema(schema: Record<string, unknown>) {
  return {
    type: 'object',
    properties: {
      json: schema,
      meta: {
        type: 'object',
        description: 'Names the fields that hold a date or another type JSON does not have',
      },
    },
    required: ['json'],
  }
}

const INPUT_EXAMPLES: Record<string, unknown> = {
  GitHubReleaseQuerySchema: { kind: 'page', repo: 'flyinghead/flycast', page: 1 },
  UpdatePrivacySchema: { followingVisible: false },
  BatchBySteamAppIdsSchema: { steamAppIds: ['220', '620'] },
  GetDeviceCompatibilitySchema: { deviceBrandName: 'Retroid', deviceModelName: 'Pocket 5' },
}

function generateInputExample(
  schemaName: string,
  schema: z.ZodType,
  jsonSchema: Record<string, unknown>,
): unknown {
  const example = INPUT_EXAMPLES[schemaName] ?? generateExampleFromSchema(jsonSchema)
  const result = schema.safeParse(example)
  if (!result.success) {
    throw new Error(`The example for ${schemaName} is not valid input: ${result.error.message}`)
  }
  return example
}

function hasListInput(jsonSchema: Record<string, unknown>): boolean {
  const { properties } = resolveReferencedSchema(jsonSchema)
  if (!isRecord(properties)) return false
  return Object.values(properties)
    .filter(isRecord)
    .some((property) => firstUnionOption(property).type === 'array')
}

function generateSwaggerEndpoints(routerInfos: RouterInfo[]): {
  endpoints: SwaggerEndpoint[]
  schemas: Record<string, unknown>
} {
  const endpoints: SwaggerEndpoint[] = []
  const schemas: Record<string, unknown> = {}
  const components = new Map<string, z.ZodType>()

  for (const routerInfo of routerInfos) {
    for (const procedure of routerInfo.procedures) {
      const method = procedure.type === 'mutation' ? 'post' : 'get'
      const path = `/${routerInfo.router}.${procedure.name}`

      let requestBody: unknown = undefined
      let parameters: unknown[] = []
      let longInputBody: unknown = undefined

      if (procedure.input) {
        const schema = getMobileApiSchema(procedure.input.name, procedure.input.module)

        if (schema) {
          const schemaName = componentName(components, procedure.input, schema)
          const jsonSchema = addComponentSchema(schemas, components, schemaName, schema)

          if (method === 'post') {
            requestBody = superJsonBody(
              schemaName,
              generateInputExample(schemaName, schema, jsonSchema),
              `SuperJSON wrapped input matching ${schemaName} schema.`,
            )
          } else {
            const schemaExample = generateInputExample(schemaName, schema, jsonSchema)
            parameters = [
              {
                name: 'input',
                in: 'query',
                required: !schema.safeParse(undefined).success,
                schema: {
                  type: 'string',
                  description: 'SuperJSON wrapped input object',
                },
                description: `SuperJSON wrapped input matching ${schemaName} schema. See components/schemas/${schemaName} for structure.`,
                example: JSON.stringify({ json: schemaExample }, null, 0),
              },
            ]
            if (hasListInput(jsonSchema)) {
              longInputBody = superJsonBody(
                schemaName,
                schemaExample,
                'The same input as the GET request, for lists that are too long for an address.',
              )
            }
          }
        }
      }

      const outputSchema = procedure.output
        ? getMobileApiSchema(procedure.output.name, procedure.output.module)
        : null
      const outputSchemaName =
        procedure.output && outputSchema
          ? componentName(components, procedure.output, outputSchema)
          : undefined
      const outputJsonSchema =
        outputSchemaName && outputSchema
          ? addComponentSchema(schemas, components, outputSchemaName, outputSchema)
          : null
      const responseDataSchema =
        outputSchemaName && outputSchema
          ? { $ref: `#/components/schemas/${outputSchemaName}` }
          : {
              type: 'object',
              description: `Response data from ${routerInfo.router}.${procedure.name}`,
            }
      const responseExample =
        getResponseExampleOverride(outputSchemaName) ??
        (outputJsonSchema
          ? generateExampleFromSchema(outputJsonSchema)
          : createGenericResponse(routerInfo.router, procedure.name))

      const security = procedure.auth === 'protected' ? [{ ClerkAuth: [] }] : []

      const endpoint: SwaggerEndpoint = {
        path,
        method,
        summary: procedure.description || `${procedure.name} - ${routerInfo.router}`,
        description: procedure.description,
        tags: [routerInfo.router],
        parameters,
        requestBody,
        longInputBody,
        responses: {
          '200': {
            description: 'Successful tRPC response',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    result: {
                      type: 'object',
                      description: 'tRPC result wrapper containing the actual response data',
                      properties: {
                        data: superJsonResponseSchema(responseDataSchema),
                      },
                    },
                  },
                  required: ['result'],
                },
                examples: {
                  success: {
                    summary: 'Successful response',
                    value: {
                      result: {
                        data: { json: responseExample },
                      },
                    },
                  },
                },
              },
            },
          },
          '400': {
            description: 'Bad Request - Invalid input parameters or malformed JSON',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TRPCError' },
                examples: {
                  invalidInput: {
                    summary: 'Invalid input example',
                    value: {
                      error: {
                        json: {
                          message: 'Input validation failed',
                          code: -32600,
                          data: {
                            code: 'BAD_REQUEST',
                            httpStatus: 400,
                            path: `${routerInfo.router}.${procedure.name}`,
                            zodError: {
                              formErrors: ['Required'],
                              fieldErrors: {},
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          '401': {
            description: 'Unauthorized - Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TRPCError' },
              },
            },
          },
          '403': {
            description: 'Forbidden - Insufficient permissions',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TRPCError' },
              },
            },
          },
          '404': {
            description: 'Not Found - Resource not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TRPCError' },
              },
            },
          },
          '500': {
            description: 'Internal Server Error',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TRPCError' },
              },
            },
          },
        },
        security,
      }

      endpoints.push(endpoint)
    }
  }

  return { endpoints, schemas }
}

function generateOpenAPISpec(endpoints: SwaggerEndpoint[], schemas: Record<string, unknown>) {
  const paths: Record<string, PathOperations> = {}

  for (const endpoint of endpoints) {
    const operations = (paths[endpoint.path] ??= {})

    operations[endpoint.method] = {
      summary: endpoint.summary,
      description: endpoint.description,
      tags: endpoint.tags,
      parameters: endpoint.parameters,
      requestBody: endpoint.requestBody,
      responses: endpoint.responses,
      security: endpoint.security,
    }

    if (endpoint.longInputBody) {
      operations.post = {
        summary: `${endpoint.summary} (long input)`,
        description: endpoint.description,
        tags: endpoint.tags,
        parameters: [],
        requestBody: endpoint.longInputBody,
        responses: endpoint.responses,
        security: endpoint.security,
      }
    }
  }

  const tags = Array.from(new Set(endpoints.flatMap((e) => e.tags))).map((tag) => ({
    name: tag,
    description: `${tag.charAt(0).toUpperCase() + tag.slice(1)} related endpoints`,
  }))

  return {
    openapi: '3.0.0',
    info: {
      title: 'EmuReady Public Integration API (mobile-compatible tRPC)',
      description: `
# EmuReady Public Integration tRPC API

API documentation for the mobile-compatible public integration surface built with tRPC.

## tRPC HTTP Method Conventions

Protected routes require authentication via Clerk JWT token in the Authorization header. Public integration requests can also include an issued API key in \`x-api-key\` for attribution and quota tracking. Invalid \`Authorization: ApiKey\` credentials are rejected.

Send a \`User-Agent\` that starts with your app's name and version, such as \`MyApp/1.2\`. This tells us which apps and versions a change to an endpoint affects.

tRPC uses HTTP method semantics with fetchRequestHandler:
- **Queries** use **GET** requests with input as query parameter. When the input is too long for an address, send the query with **POST** and the input in the request body
- **Mutations** use **POST** requests with input in request body

### Schema References:

All input schemas are defined in the **components/schemas** section. When you see a parameter referencing a schema (e.g., GetEmulatorsSchema), check the schemas section for the complete structure with field types, validations, and defaults.

### Usage Examples:

\`\`\`bash
# Query: Get games with search and limit (GET with SuperJSON wrapped input)
# Schema: See components/schemas/GetGamesSchema
curl -X GET "https://www.emuready.com/api/mobile/trpc/games.get?input=%7B%22json%22%3A%7B%22search%22%3A%22mario%22%2C%22limit%22%3A5%7D%7D" \\
  -H "Content-Type: application/json"

# Query: Get popular games (GET, no input required)
curl -X GET "https://www.emuready.com/api/mobile/trpc/games.getPopularGames" \\
  -H "Content-Type: application/json"

# Query: Get Handheld Reports with filters (GET with SuperJSON wrapped input)
curl -X GET "https://www.emuready.com/api/mobile/trpc/listings.get?input=%7B%22json%22%3A%7B%22page%22%3A1%2C%22limit%22%3A10%2C%22search%22%3A%22zelda%22%7D%7D" \\
  -H "Content-Type: application/json"

# Mutation: Create a Handheld Report (POST with request body)
curl -X POST "https://www.emuready.com/api/mobile/trpc/listings.create" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \\
  -d '{"json":{"gameId":"GAME_ID","deviceId":"DEVICE_ID","emulatorId":"EMULATOR_ID","performanceId":1}}'

# Protected query with authentication (GET with auth header)
curl -X GET "https://www.emuready.com/api/mobile/trpc/listings.mine" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
\`\`\`

### Important Notes:

**For Queries (GET requests):**
✅ Use GET method
✅ Send input wrapped in SuperJSON format: \`{"json":{"field":"value"}}\`
✅ URL-encode the entire JSON string
✅ Many endpoints have defaults and don't require input
✅ Input parameter format: \`?input={"json":{"field":"value"}}\` (URL-encoded)

**For Mutations (POST requests):**
✅ Use POST method
✅ Send input in the request body, wrapped in SuperJSON format: \`{"json":{"field":"value"}}\`
✅ Set Content-Type: application/json

### Response Format:
All responses are wrapped in a tRPC result object. The data is in \`result.data.json\`:
\`\`\`json
{
  "result": {
    "data": {
      "json": /* response data */
    }
  }
}
\`\`\`

### Error Response Format:
\`\`\`json
{
  "error": {
    "json": {
      "message": "Error message",
      "code": -32600,
      "data": {
        "code": "BAD_REQUEST",
        "httpStatus": 400,
        "path": "games.get"
      }
    }
  }
}
\`\`\`

This API provides endpoints for:
- Handheld Reports
- User authentication and profiles  
- Device and hardware information
- Emulator data and compatibility
- Community features (comments, votes)
      `,
      version: '1.0.0',
      contact: {
        name: 'EmuReady API Support',
        url: 'https://github.com/Producdevity/EmuReady',
      },
      license: {
        name: 'GPL-3.0-or-later',
        url: 'https://github.com/Producdevity/EmuReady/blob/master/LICENSE',
      },
    },
    servers: [
      {
        url: '/api/mobile/trpc',
        description: 'Mobile-compatible public integration API base URL',
      },
    ],
    security: [
      {
        ClerkAuth: [],
      },
    ],
    components: {
      securitySchemes: {
        ClerkAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Clerk JWT token obtained from authentication',
        },
      },
      schemas: {
        TRPCError: {
          type: 'object',
          description: 'tRPC error response format',
          properties: {
            error: {
              type: 'object',
              properties: {
                json: {
                  type: 'object',
                  properties: {
                    message: {
                      type: 'string',
                      description: 'Error message, often includes validation details',
                    },
                    code: {
                      type: 'number',
                      description: 'tRPC error code (-32600 for BAD_REQUEST, etc.)',
                    },
                    data: {
                      type: 'object',
                      properties: {
                        code: {
                          type: 'string',
                          description: 'Error type code (BAD_REQUEST, UNAUTHORIZED, etc.)',
                        },
                        httpStatus: {
                          type: 'number',
                          description: 'HTTP status code',
                        },
                        path: {
                          type: 'string',
                          description: 'tRPC procedure path (e.g., "games.get")',
                        },
                        zodError: {
                          type: 'object',
                          description: 'Zod validation error details (if applicable)',
                          properties: {
                            formErrors: {
                              type: 'array',
                              items: { type: 'string' },
                            },
                            fieldErrors: {
                              type: 'object',
                              additionalProperties: {
                                type: 'array',
                                items: { type: 'string' },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                  required: ['message', 'code', 'data'],
                },
              },
              required: ['json'],
            },
          },
          required: ['error'],
        },
        ...schemas,
      },
    },
    tags,
    paths,
  }
}

interface EndpointInfo extends Operation {
  path: string
  method: string
}

function requestBodyLines({ method, requestBody }: EndpointInfo): string {
  if (!requestBody) return ''
  const label = method === 'post' ? 'Request Body' : 'Request Body (POST)'
  return `- **${label}**: \`{"json": …}\`, required\n- **Content-Type**: application/json`
}

function generateMarkdownDocs(openApiSpec: ReturnType<typeof generateOpenAPISpec>): string {
  const { info, paths } = openApiSpec
  const endpoints = Object.entries(paths).map(([path, operations]): EndpointInfo => {
    const [operation] = Object.values(operations)
    return {
      path,
      ...operation,
      method: Object.keys(operations).join(' or '),
      requestBody: operations.post?.requestBody,
    }
  })

  const publicEndpoints = endpoints.filter((e) => !e.security || e.security.length === 0)
  const protectedEndpoints = endpoints.filter((e) => e.security && e.security.length > 0)

  return `# ${info.title}

*Generated by \`pnpm docs:generate\`. Do not edit by hand.*

## Summary
- **Total Endpoints**: ${endpoints.length}
- **Public Endpoints**: ${publicEndpoints.length}
- **Protected Endpoints**: ${protectedEndpoints.length}
- **OpenAPI Version**: ${openApiSpec.openapi}

## Base URL
\`${openApiSpec.servers[0].url}\`

## Authentication
Protected endpoints require Bearer token authentication using Clerk JWT. Public integration requests can also include an issued API key in \`x-api-key\`.

## Identify your app
Send a \`User-Agent\` that starts with your app's name and version, such as \`MyApp/1.2\`. This tells us which apps and versions a change to an endpoint affects.

## Request limits
One HTTP request counts once, also when it is a batch.

- **Without a key**: 100 requests in 3 minutes for each IP address. Reading needs no key.
- **With your API key** in \`x-api-key\`: the quota of the key per minute, week and month counts instead, for all users of your app together. A key only changes the limit, never what you can read or change. An unknown, revoked or expired key counts as no key, and a key without a quota leaves the limit per IP address or user in place.
- **With the session token of a user**: 1,000 requests in 3 minutes for each user.

Over the limit the answer is \`429\`. \`Retry-After\` says how many seconds to wait, \`X-RateLimit-Limit\` how many requests fit, and \`X-RateLimit-Window\` in how many milliseconds.

## Interactive Documentation
- **Swagger UI**: [/docs/api/swagger](https://emuready.com/docs/api/swagger)
- **OpenAPI JSON**: [/api-docs/mobile-openapi.json](https://emuready.com/api-docs/mobile-openapi.json)

## Endpoints

### Public Endpoints (No Authentication Required)

${publicEndpoints
  .map(
    (endpoint, index) => `
#### ${index + 1}. **${endpoint.path.split('.').pop()}**
- **Method**: ${endpoint.method.toUpperCase()}
- **Path**: \`${endpoint.path}\`
- **Description**: ${endpoint.summary}
${endpoint.tags ? `- **Tags**: ${endpoint.tags.join(', ')}` : ''}
${requestBodyLines(endpoint)}
`,
  )
  .join('')}

### Protected Endpoints (Authentication Required)

${protectedEndpoints
  .map(
    (endpoint, index) => `
#### ${index + 1}. **${endpoint.path.split('.').pop()}**
- **Method**: ${endpoint.method.toUpperCase()}
- **Path**: \`${endpoint.path}\`
- **Description**: ${endpoint.summary}
${endpoint.tags ? `- **Tags**: ${endpoint.tags.join(', ')}` : ''}
${requestBodyLines(endpoint)}
- **Authentication**: Bearer token required
`,
  )
  .join('')}

## Error Handling

All endpoints return consistent error responses:

\`\`\`json
{
  "error": {
    "json": {
      "message": "Error description",
      "code": -32600,
      "data": {
        "code": "TRPC_ERROR_CODE",
        "httpStatus": 400
      }
    }
  }
}
\`\`\`

Common error codes:
- \`UNAUTHORIZED\`: Missing or invalid authentication
- \`FORBIDDEN\`: User lacks permission
- \`NOT_FOUND\`: Resource not found
- \`BAD_REQUEST\`: Invalid input parameters
- \`INTERNAL_SERVER_ERROR\`: Server error

---
*This documentation is automatically generated from tRPC procedures and OpenAPI specifications.*
`
}

async function main() {
  console.log('Scanning mobile router files...')

  const mobileRoutersDir = join(process.cwd(), 'src/server/api/routers/mobile')
  const routerFiles = readdirSync(mobileRoutersDir)
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .map((file) => join(mobileRoutersDir, file))

  console.log(`Found ${routerFiles.length} router files:`)
  routerFiles.forEach((file) => console.log(`  - ${file.split('/').pop()}`))

  console.log('\nExtracting router information...')
  const routerInfos: RouterInfo[] = []

  for (const file of routerFiles) {
    const info = extractRouterInfo(file)
    if (info) {
      routerInfos.push(info)
      console.log(`  ${info.router}: ${info.procedures.length} procedures`)
    }
  }

  console.log('\nGenerating Swagger endpoints...')
  const { endpoints, schemas } = generateSwaggerEndpoints(routerInfos)
  console.log(`Generated ${endpoints.length} API endpoints`)
  console.log(`Collected ${Object.keys(schemas).length} schema definitions`)

  console.log('\nCreating OpenAPI specification...')
  const openApiSpec = generateOpenAPISpec(endpoints, schemas)

  const outputDir = join(process.cwd(), 'public/api-docs')
  const docsDir = join(process.cwd(), 'docs')
  const jsonOutputFile = join(outputDir, 'mobile-openapi.json')
  const mdOutputFile = join(docsDir, 'MOBILE_API.md')

  mkdirSync(outputDir, { recursive: true })
  mkdirSync(docsDir, { recursive: true })
  writeFileSync(jsonOutputFile, JSON.stringify(openApiSpec, null, 2))

  console.log('\nGenerating Markdown documentation...')
  const markdownDocs = generateMarkdownDocs(openApiSpec)
  writeFileSync(mdOutputFile, markdownDocs)

  console.log(`\nAPI documentation generated successfully!`)
  console.log(`OpenAPI JSON: ${jsonOutputFile}`)
  console.log(`Markdown docs: ${mdOutputFile}`)
  console.log(`Available at: /api-docs/mobile-openapi.json`)
  console.log(`\nSummary:`)
  console.log(`  - Routers: ${routerInfos.length}`)
  console.log(`  - Total Endpoints: ${endpoints.length}`)
  console.log(`  - Tags: ${openApiSpec.tags.length}`)

  const endpointsByRouter = endpoints.reduce(
    (acc, endpoint) => {
      const router = endpoint.tags[0]
      acc[router] = (acc[router] || 0) + 1
      return acc
    },
    {} as Record<string, number>,
  )

  console.log(`\nEndpoints by router:`)
  Object.entries(endpointsByRouter).forEach(([router, count]) => {
    console.log(`  - ${router}: ${count} endpoints`)
  })
}

main().catch((err) => {
  console.error('Script failed:', err)
  process.exit(1)
})
