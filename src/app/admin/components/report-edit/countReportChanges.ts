import { isCustomFieldValueEmpty } from '@/utils/custom-fields'

interface ReportValues {
  customFieldValues?: { customFieldDefinitionId: string; value?: unknown }[] | null
}

/** Fields without an answer in the stored report count once they get one. */
export function countReportChanges<TValues extends ReportValues>(
  stored: TValues,
  current: TValues,
): number {
  const { customFieldValues: storedAnswers, ...storedFields } = stored
  const { customFieldValues: answers, ...fields } = current
  const answerById = new Map(
    storedAnswers?.map((answer) => [answer.customFieldDefinitionId, answer.value]),
  )
  const storedByName = new Map(Object.entries(storedFields))

  return (
    Object.entries(fields).filter(([name, value]) => !isSame(storedByName.get(name), value))
      .length +
    (answers ?? []).filter(
      (answer) => !isSame(answerById.get(answer.customFieldDefinitionId), answer.value),
    ).length
  )
}

/** Number fields hold text while they are edited. */
function isSame(stored: unknown, current: unknown) {
  if (isCustomFieldValueEmpty(stored) || isCustomFieldValueEmpty(current)) {
    return isCustomFieldValueEmpty(stored) && isCustomFieldValueEmpty(current)
  }
  return String(stored) === String(current)
}
