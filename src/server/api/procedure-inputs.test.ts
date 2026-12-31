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

const PAGE_NUMBER = /^(page|offset|\w+Page)$/
const IMPOSSIBLE_NUMBERS = [1.5, -1, Number.MAX_SAFE_INTEGER + 1]

/** The page numbers a schema takes, each with the smallest input around it. */
function pageNumbers(schema: z.ZodType) {
  return objectVariants(toInputJsonSchema(schema)).flatMap((variant) =>
    Object.keys(variant.properties ?? {})
      .filter((name) => PAGE_NUMBER.test(name))
      .map((name) => ({
        name,
        accepts: (value: number) =>
          schema.safeParse({ ...Object(sampleOf(variant)), [name]: value }).success,
      })),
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

  it('refuse page numbers that can never work', () => {
    const fields = PROCEDURES.flatMap(({ path, inputs }) =>
      inputs.flatMap(pageNumbers).map((field) => ({ ...field, path })),
    )
    const wronglyAccepted = fields.flatMap(({ path, name, accepts }) => {
      // The last page number is safe itself, but its offset is not.
      const impossible =
        name === 'offset' ? IMPOSSIBLE_NUMBERS : [...IMPOSSIBLE_NUMBERS, Number.MAX_SAFE_INTEGER]
      return impossible.filter(accepts).map((value) => `${path}: ${name} ${value}`)
    })

    expect(fields.length).toBeGreaterThan(0)
    expect(fields.filter(({ accepts }) => !accepts(1)).map(({ path }) => path)).toEqual([])
    expect(wronglyAccepted).toEqual([])
  })
})
