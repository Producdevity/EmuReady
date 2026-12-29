export interface ReportResultValues {
  performanceId: number | undefined
  notes: string | null | undefined
  customFieldValues: { customFieldDefinitionId: string; value?: unknown }[]
}
