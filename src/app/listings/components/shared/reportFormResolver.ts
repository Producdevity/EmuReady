import { zodResolver } from '@hookform/resolvers/zod'
import { type FieldValues, type Resolver } from 'react-hook-form'
import { type z } from 'zod'

export const REQUIRED_MESSAGE = 'Required'

// Zod 4 reports a missing value as "Invalid input: expected …, received undefined".
function missingValueError(issue: z.core.$ZodRawIssue): string | undefined {
  return issue.code === 'invalid_type' && issue.input === undefined ? REQUIRED_MESSAGE : undefined
}

export function reportFormResolver<Input extends FieldValues, Context, Output>(
  schema: z.ZodType<Output, Input>,
): Resolver<Input, Context, Output> {
  return zodResolver(schema, { error: missingValueError })
}
