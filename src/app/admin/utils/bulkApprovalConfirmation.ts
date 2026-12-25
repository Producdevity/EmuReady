import { type useConfirmDialog } from '@/components/ui'
import { type Severity } from '@/schemas/common'
import { formatCountLabel } from '@/utils/text'

interface RiskProfileSummary {
  highestSeverity: Severity | null
}

interface ReportWithRisk {
  id: string
  author?: { name: string | null } | null
  authorRiskProfile?: RiskProfileSummary | null
  submissionRiskProfile?: RiskProfileSummary | null
}

function hasRisk(report: ReportWithRisk) {
  return Boolean(
    report.submissionRiskProfile?.highestSeverity ?? report.authorRiskProfile?.highestSeverity,
  )
}

export function confirmBulkApproval(
  reports: readonly ReportWithRisk[],
  selectedIds: readonly string[],
  confirm: ReturnType<typeof useConfirmDialog>,
  noun: string,
): Promise<boolean> {
  const label = formatCountLabel(noun, selectedIds.length)
  const riskyReports = reports.filter(
    (report) => selectedIds.includes(report.id) && hasRisk(report),
  )
  const authors = [...new Set(riskyReports.map((report) => report.author?.name ?? 'Unnamed user'))]

  return confirm({
    title: `Approve ${label}?`,
    description: 'Reports of banned users are rejected instead.',
    details:
      riskyReports.length > 0
        ? [
            {
              label: 'With a risk warning',
              value: String(riskyReports.length),
              tone: 'danger',
            },
            { label: 'Sent by', value: authors.join(', ') },
          ]
        : undefined,
    confirmText: `Approve ${label}`,
  })
}
