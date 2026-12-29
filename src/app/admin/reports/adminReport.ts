import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { type RouterOutput } from '@/types/trpc'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'

type ListingReportWithDetails = RouterOutput['listingReports']['get']['reports'][number]
type PcListingReportWithDetails = RouterOutput['pcListingReports']['get']['reports'][number]

const ADMIN_REPORT_KIND = {
  HANDHELD: 'handheld',
  PC: 'pc',
  USERS: 'users',
} as const

const REPORT_TYPES = [
  { value: ADMIN_REPORT_KIND.HANDHELD, label: `${REPORT_KINDS.handheld.label}s` },
  { value: ADMIN_REPORT_KIND.PC, label: `${REPORT_KINDS.pc.label}s` },
  { value: ADMIN_REPORT_KIND.USERS, label: 'Users' },
] as const

export type AdminReportKind = (typeof REPORT_TYPES)[number]['value']

export function isAdminReportKind(value: string): value is AdminReportKind {
  return REPORT_TYPES.some((reportType) => reportType.value === value)
}

export function toHandheldAdminReport(report: ListingReportWithDetails) {
  return {
    kind: ADMIN_REPORT_KIND.HANDHELD,
    id: report.id,
    reason: report.reason,
    status: report.status,
    description: report.description,
    reviewNotes: report.reviewNotes,
    reviewedAt: report.reviewedAt,
    createdAt: report.createdAt,
    reportedBy: report.reportedBy,
    reviewedBy: report.reviewedBy,
    compatibilityReport: {
      id: report.listing.id,
      href: reportHref('handheld', report.listing.id),
      reportLabel: REPORT_KINDS.handheld.label,
      game: report.listing.game,
      status: report.listing.status,
      performance: report.listing.performance,
      notes: report.listing.notes,
      flagCount: report.listing._count.reports,
      hardwareLabel: brandedName(report.listing.device),
      emulatorName: report.listing.emulator.name,
      author: report.listing.author,
    },
  }
}

export function toPcAdminReport(report: PcListingReportWithDetails) {
  return {
    kind: ADMIN_REPORT_KIND.PC,
    id: report.id,
    reason: report.reason,
    status: report.status,
    description: report.description,
    reviewNotes: report.reviewNotes,
    reviewedAt: report.reviewedAt,
    createdAt: report.createdAt,
    reportedBy: report.reportedBy,
    reviewedBy: report.reviewedBy,
    compatibilityReport: {
      id: report.pcListing.id,
      href: reportHref('pc', report.pcListing.id),
      reportLabel: REPORT_KINDS.pc.label,
      game: report.pcListing.game,
      status: report.pcListing.status,
      performance: report.pcListing.performance,
      notes: report.pcListing.notes,
      flagCount: report.pcListing._count.reports,
      hardwareLabel: `${brandedName(report.pcListing.cpu)} / ${graphicsLabel(report.pcListing.gpu)}`,
      emulatorName: report.pcListing.emulator.name,
      author: report.pcListing.author,
    },
  }
}

export type AdminReportWithDetails =
  ReturnType<typeof toHandheldAdminReport> | ReturnType<typeof toPcAdminReport>
