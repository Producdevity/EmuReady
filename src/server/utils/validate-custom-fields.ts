import { isDeepStrictEqual } from 'node:util'
import * as z from 'zod'
import { RANGE_FALLBACK } from '@/features/emulators/shared/custom-field-attributes.schemas'
import { AppError, ResourceError } from '@/lib/errors'
import { validateData } from '@/server/utils/validation'
import { isCustomFieldValueValid } from '@/utils/custom-field-validation'
import { isCustomFieldValueEmpty } from '@/utils/custom-fields'
import { CustomFieldType } from '@orm'
import { type Prisma } from '@orm/client'

type PrismaTransactionClient = Omit<
  Prisma.TransactionClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>

export const ANSWER_DEFINITION_SELECT = {
  id: true,
  label: true,
  type: true,
  isRequired: true,
  options: true,
  rangeMin: true,
  rangeMax: true,
} satisfies Prisma.CustomFieldDefinitionSelect

export type AnswerDefinition = Prisma.CustomFieldDefinitionGetPayload<{
  select: typeof ANSWER_DEFINITION_SELECT
}>

interface Answer {
  customFieldDefinitionId: string
  value?: unknown
}

const AnswersSchema = z.array(
  z.object({ customFieldDefinitionId: z.string(), value: z.unknown().optional() }),
)

/**
 * Refuses an answer to a setting of another emulator, a setting answered twice and an answer the
 * report form would refuse. An answer equal to the one already saved is kept as it is, so a report
 * older than a setting's current options can still be corrected.
 */
export function assertAnswersFit(
  definitions: readonly AnswerDefinition[],
  emulatorId: string,
  answers: readonly Answer[],
  saved: readonly Answer[] = [],
): void {
  const definitionsById = new Map(definitions.map((definition) => [definition.id, definition]))
  const answered = new Set<string>()
  for (const answer of answers) {
    const definition = definitionsById.get(answer.customFieldDefinitionId)
    if (!definition) {
      return ResourceError.customField.invalidForEmulator(
        answer.customFieldDefinitionId,
        emulatorId,
      )
    }
    if (answered.has(definition.id)) {
      return AppError.badRequest(`Custom field '${definition.label}' is answered more than once`)
    }
    answered.add(definition.id)

    if (isCustomFieldValueEmpty(answer.value)) continue
    const previous = saved.find((item) => item.customFieldDefinitionId === definition.id)
    if (previous && isDeepStrictEqual(previous.value, answer.value)) continue
    if (!isCustomFieldValueValid(definition, answer.value)) {
      return AppError.badRequest(invalidAnswerMessage(definition))
    }
  }
}

function invalidAnswerMessage(definition: AnswerDefinition): string {
  const field = `Custom field '${definition.label}'`
  switch (definition.type) {
    case CustomFieldType.URL:
      return `${field} must be a valid URL`
    case CustomFieldType.SELECT:
      return `${field} must be one of its options`
    case CustomFieldType.RANGE:
      return `${field} must be a number from ${definition.rangeMin ?? RANGE_FALLBACK.min} to ${definition.rangeMax ?? RANGE_FALLBACK.max}`
    case CustomFieldType.BOOLEAN:
      return `${field} must be yes or no`
    default:
      return `${field} has an invalid value`
  }
}

export async function validateCustomFields(
  tx: PrismaTransactionClient,
  emulatorId: string,
  customFieldValues?: Answer[] | null,
): Promise<void> {
  const answers = customFieldValues
    ? validateData(AnswersSchema, customFieldValues, {
        customMessage: 'Invalid custom field values format',
      })
    : []
  const definitions = await tx.customFieldDefinition.findMany({
    where: { emulatorId },
    select: ANSWER_DEFINITION_SELECT,
  })

  assertAnswersFit(definitions, emulatorId, answers)

  const missing = definitions.find(
    (definition) =>
      definition.isRequired &&
      isCustomFieldValueEmpty(
        answers.find((answer) => answer.customFieldDefinitionId === definition.id)?.value,
      ),
  )
  if (missing) return AppError.missingRequiredField(missing.label)
}
