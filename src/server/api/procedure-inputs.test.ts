import { describe, expect, it } from 'vitest'
import {
  objectVariants,
  PROCEDURES,
  sampleInput,
  sampleOf,
  toInputJsonSchema,
} from '@/test/procedures'
import type * as z from 'zod'

function losesDefaults(schema: z.ZodType): boolean {
  const omitted = schema.safeParse(undefined)
  const empty = schema.safeParse({})
  if (!omitted.success || !empty.success) return false
  const hasDefaults = Object.keys(Object(empty.data)).length > 0
  return hasDefaults && JSON.stringify(omitted.data) !== JSON.stringify(empty.data)
}

const PAGE = /^(page|\w+Page)$/
const OFFSET = /^offset$/
const LIMIT = /^(limit|\w+Limit)$/
/** Numbers that go into an Int column as they are. */
const STORED_INTEGER =
  /^(performanceIds?|tgdbGameIds?|memory(Size|Min|Max)|displayOrder|rank|replacementId|versionCode)$/
const IMPOSSIBLE_NUMBERS = [1.5, -1, Number.MAX_SAFE_INTEGER + 1]

interface NumberField {
  name: string
  isUsable: boolean
  accepts: (value: number) => boolean
}

/** The fields a schema takes, each with the smallest input around it. A list gets one number. */
function numberFields(schema: z.ZodType): NumberField[] {
  return objectVariants(toInputJsonSchema(schema)).flatMap((variant) =>
    Object.keys(variant.properties ?? {}).map((name) => {
      const accepts = (value: unknown) =>
        schema.safeParse({ ...Object(sampleOf(variant)), [name]: value }).success
      const isUsable = [1, 30].some(accepts)
      if (isUsable) return { name, isUsable, accepts }
      return { name, isUsable: accepts([1]), accepts: (value: number) => accepts([value]) }
    }),
  )
}

const FIELDS = PROCEDURES.flatMap(({ path, inputs }) =>
  inputs.flatMap(numberFields).map((field) => ({ ...field, path })),
)

function fieldsNamed(...patterns: RegExp[]) {
  return FIELDS.filter(({ name }) => patterns.some((pattern) => pattern.test(name)))
}

function wronglyAccepted(fields: typeof FIELDS, values: number[]) {
  return fields.flatMap(({ path, name, accepts }) =>
    values.filter(accepts).map((value) => `${path}: ${name} ${value}`),
  )
}

describe('procedure inputs', () => {
  it('apply the same defaults whether the input is omitted or empty', () => {
    const inconsistent = PROCEDURES.filter(({ inputs }) => inputs.some(losesDefaults)).map(
      ({ path }) => path,
    )

    expect(PROCEDURES.length).toBeGreaterThan(0)
    expect(inconsistent).toEqual([])
  })

  it('accept the sample that the access tests send', () => {
    const refused = PROCEDURES.filter((procedure) =>
      procedure.inputs.some((schema) => !schema.safeParse(sampleInput(procedure)).success),
    ).map(({ path }) => path)

    expect(refused).toEqual([])
  })

  it('take a number in every field that is checked below', () => {
    const unusable = fieldsNamed(PAGE, OFFSET, LIMIT, STORED_INTEGER).filter(
      ({ isUsable }) => !isUsable,
    )

    expect(unusable.map(({ path, name }) => `${path}: ${name}`)).toEqual([])
  })

  it('refuse page numbers that can never work', () => {
    const pages = fieldsNamed(PAGE)
    const offsets = fieldsNamed(OFFSET)

    expect(pages.length).toBeGreaterThan(0)
    expect(offsets.length).toBeGreaterThan(0)
    expect(wronglyAccepted(offsets, IMPOSSIBLE_NUMBERS)).toEqual([])
    // The last page number is safe itself, but its offset is not.
    expect(wronglyAccepted(pages, [...IMPOSSIBLE_NUMBERS, Number.MAX_SAFE_INTEGER])).toEqual([])
  })

  it.each([
    {
      input: 'page 0',
      field: PAGE,
      value: 0,
      paths: ['devices.get', 'socs.get', 'games.getPendingGames', 'mobile.socs.get'],
    },
    {
      input: 'limit 0',
      field: LIMIT,
      value: 0,
      paths: [
        'devices.get',
        'deviceBrands.get',
        'socs.get',
        'games.getPendingGames',
        'mobile.socs.get',
        'mobile.deviceBrands.get',
      ],
    },
    {
      input: 'a fraction as limit',
      field: LIMIT,
      value: 1.5,
      paths: ['igdb.searchGames', 'mobile.general.searchSuggestions'],
    },
  ])('refuse $input, apart from the known exceptions', ({ field, value, paths }) => {
    const accepting = fieldsNamed(field).filter(({ accepts }) => accepts(value))

    expect(accepting.map(({ path }) => path).sort()).toEqual([...paths].sort())
  })

  it('refuse numbers that an Int column cannot store', () => {
    const scaleIds = fieldsNamed(/^id$/).filter(({ path }) => path.startsWith('performanceScales.'))
    const fields = [...fieldsNamed(STORED_INTEGER), ...scaleIds]

    expect(new Set(fields.map(({ name }) => name)).size).toBe(12)
    expect(wronglyAccepted(fields, [1.5, 2 ** 31, -(2 ** 31) - 1])).toEqual([])
  })
})
