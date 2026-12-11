export type ConfigValue = string | number | boolean

interface AnswerTable<Value extends ConfigValue> {
  /** Returns undefined for an answer the emulator has no value for. */
  toConfig: (answer: unknown) => Value | undefined
  /** Returns undefined for a value the form has no answer for. */
  fromConfig: (value: unknown) => string | undefined
}

function normalize(value: unknown): string {
  return String(value).trim().toLowerCase()
}

/** Pairs form answers with an emulator's own values. Former answers exist only in older reports. */
export function answerTable<Value extends string | number>(
  values: Record<string, Value>,
  formerAnswers: Record<string, Value> = {},
): AnswerTable<Value> {
  const valueByAnswer = new Map(
    Object.entries({ ...formerAnswers, ...values }).map(([answer, value]) => [
      normalize(answer),
      value,
    ]),
  )
  const answerByValue = new Map(
    Object.entries(values).map(([answer, value]) => [normalize(value), answer]),
  )

  return {
    toConfig: (answer) => valueByAnswer.get(normalize(answer)),
    fromConfig: (value) => answerByValue.get(normalize(value)),
  }
}

export function parseFlag(value: unknown): boolean | undefined {
  const text = normalize(value)
  if (text === 'true' || text === '1') return true
  if (text === 'false' || text === '0') return false
  return undefined
}
