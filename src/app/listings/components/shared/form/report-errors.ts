import { type FieldErrors, type FieldValues, get } from 'react-hook-form'

const FIELDS = [
  'gameId',
  'emulatorId',
  'deviceId',
  'cpuId',
  'gpuId',
  'memorySize',
  'os',
  'osVersion',
  'performanceId',
  'notes',
]

export interface ReportError {
  name: string
  message: string
}

export function getAnswerName(index: number) {
  return `customFieldValues.${index}.value` as const
}

/** The errors in the order of the fields on the page. */
export function getReportErrors(
  errors: FieldErrors<FieldValues>,
  shownSettings: readonly number[],
): ReportError[] {
  return [...FIELDS, ...shownSettings.map(getAnswerName)].flatMap((name) => {
    const message: unknown = get(errors, `${name}.message`)
    return typeof message === 'string' ? [{ name, message }] : []
  })
}
