/** The part every report form has, whatever its hardware. */
export interface ReportResultValues {
  performanceId: number | undefined
  notes: string | null | undefined
  customFieldValues: { customFieldDefinitionId: string; value?: unknown }[]
}
