import { ReportDeletionReason } from '@orm'

export const REPORT_DELETION_REASON_LABELS: Record<ReportDeletionReason, string> = {
  DUPLICATE: 'Duplicate',
  SPAM: 'Spam',
  WRONG_GAME_OR_HARDWARE: 'Wrong game or hardware',
  BREAKS_RULES: 'Breaks the rules',
  AUTHOR_REQUEST: 'The author asked for it',
  OTHER: 'Other',
}

export const REPORT_DELETION_REASON_OPTIONS = Object.values(ReportDeletionReason).map((reason) => ({
  value: reason,
  label: REPORT_DELETION_REASON_LABELS[reason],
}))
