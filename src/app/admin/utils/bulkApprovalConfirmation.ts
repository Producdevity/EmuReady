import { getReviewRiskGroups, type ReviewSource } from '@/components/compatibility/review'
import { type useConfirmDialog } from '@/components/ui'
import { formatCountLabel } from '@/utils/text'
import { getAuthorName } from './user-name'

type ReportWithRisk = Pick<
  ReviewSource,
  'author' | 'authorRiskProfile' | 'submissionRiskProfile'
> & {
  game: { title: string }
}

/** Asks before a group of reports is approved, and names every report with a warning. */
export function confirmBulkApproval(
  reports: readonly ReportWithRisk[],
  confirm: ReturnType<typeof useConfirmDialog>,
  noun: string,
): Promise<boolean> {
  const label = formatCountLabel(noun, reports.length)
  const warnings = reports.flatMap((report) => {
    const signals = getReviewRiskGroups(report).flatMap((group) => group.signals)
    if (signals.length === 0) return []
    return {
      label: getAuthorName(report.author),
      value: `${report.game.title}: ${signals.map((signal) => signal.label).join(', ')}`,
    }
  })

  return confirm({
    title: `Approve ${label}?`,
    description: [
      warnings.length > 0 &&
        `${formatCountLabel(noun, warnings.length)} ${warnings.length === 1 ? 'has' : 'have'} a warning.`,
      'Reports of banned users are rejected instead.',
    ]
      .filter(Boolean)
      .join(' '),
    details: warnings,
    confirmText: `Approve ${label}`,
  })
}
