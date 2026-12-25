export interface ReportStats {
  total?: number
  approved?: number
  pending?: number
  rejected?: number
}

export function getReportFacts(stats: ReportStats | undefined) {
  return [
    { value: stats?.total, label: 'reports' },
    { value: stats?.approved, label: 'approved' },
    { value: stats?.pending, label: 'pending' },
    { value: stats?.rejected, label: 'rejected' },
  ]
}
