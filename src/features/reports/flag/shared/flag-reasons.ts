import { ReportReason } from '@orm'

export const FLAG_REASON_OPTIONS = [
  { value: ReportReason.SPAM, label: 'Spam or repetitive content' },
  {
    value: ReportReason.INAPPROPRIATE_CONTENT,
    label: 'Inappropriate or offensive content',
  },
  {
    value: ReportReason.MISLEADING_INFORMATION,
    label: 'Misleading or false information',
  },
  { value: ReportReason.FAKE_LISTING, label: 'Fake or fabricated report' },
  { value: ReportReason.COPYRIGHT_VIOLATION, label: 'Copyright violation' },
  { value: ReportReason.OTHER, label: 'Other (please specify)' },
] as const

export type FlagReason = (typeof FLAG_REASON_OPTIONS)[number]['value']

/** Short names for lists and record pages. */
export const FLAG_REASON_NAMES: Record<ReportReason, string> = {
  [ReportReason.SPAM]: 'Spam',
  [ReportReason.INAPPROPRIATE_CONTENT]: 'Offensive content',
  [ReportReason.MISLEADING_INFORMATION]: 'Wrong information',
  [ReportReason.FAKE_LISTING]: 'Fake report',
  [ReportReason.COPYRIGHT_VIOLATION]: 'Copyright violation',
  [ReportReason.OTHER]: 'Other',
}
