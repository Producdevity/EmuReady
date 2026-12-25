import { type FieldErrors, type ResolverOptions } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { REQUIRED_MESSAGE, reportFormResolver } from './reportFormResolver'

const schema = z.object({
  gameId: z.string(),
  notes: z.string().min(5),
})

type FormState = Partial<z.input<typeof schema>>

const options: ResolverOptions<FormState> = {
  fields: {},
  shouldUseNativeValidation: false,
}

async function validate(values: FormState): Promise<FieldErrors<FormState>> {
  const resolve = reportFormResolver<FormState, undefined, z.output<typeof schema>>(schema)
  const result = await resolve(values, undefined, options)
  return result.errors
}

describe('reportFormResolver', () => {
  it('reports a missing value as required', async () => {
    const errors = await validate({ notes: 'long enough' })

    expect(errors.gameId?.message).toBe(REQUIRED_MESSAGE)
  })

  it('keeps the schema message for a present but invalid value', async () => {
    const errors = await validate({ gameId: 'g1', notes: 'ab' })

    expect(errors.notes?.message).not.toBe(REQUIRED_MESSAGE)
    expect(errors.gameId).toBeUndefined()
  })
})
