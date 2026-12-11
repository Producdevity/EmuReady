import { AppError } from '@/lib/errors'
import { getAnsweredCustomFields } from '@/utils/custom-fields'
import { Prisma } from '@orm/client'

function isJsonRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }

  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function toPrismaNestedJsonValue(value: unknown): Prisma.InputJsonValue | null {
  if (value === null) return null
  if (typeof value === 'string') return value
  if (typeof value === 'number') return value
  if (typeof value === 'boolean') return value
  if (Array.isArray(value)) return value.map(toPrismaNestedJsonValue)
  if (isJsonRecord(value)) {
    const result: Record<string, Prisma.InputJsonValue | null> = {}
    for (const [key, entryValue] of Object.entries(value)) {
      result[key] = toPrismaNestedJsonValue(entryValue)
    }

    return result
  }

  return AppError.invalidInput('customFieldValues')
}

export function toPrismaCustomFieldValue(
  value: unknown,
): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  if (value === undefined) return Prisma.JsonNull

  const normalizedValue = toPrismaNestedJsonValue(value)
  if (normalizedValue === null) return Prisma.JsonNull

  return normalizedValue
}

/** The rows to save with a report: one for each setting that has an answer. */
export function toCustomFieldValueRows(answers: Parameters<typeof getAnsweredCustomFields>[0]) {
  return getAnsweredCustomFields(answers).map((answer) => ({
    customFieldDefinitionId: answer.customFieldDefinitionId,
    value: toPrismaCustomFieldValue(answer.value),
  }))
}
