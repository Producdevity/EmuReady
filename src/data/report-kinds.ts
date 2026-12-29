import { type ListingType } from '@/schemas/common'

interface ReportKind {
  label: string
  noun: string
  path: string
}

export const REPORT_KINDS: Record<ListingType, ReportKind> = {
  handheld: { label: 'Handheld Report', noun: 'handheld report', path: '/listings' },
  pc: { label: 'PC Report', noun: 'PC report', path: '/pc-listings' },
}

export function reportHref(reportType: ListingType, reportId: string): string {
  return `${REPORT_KINDS[reportType].path}/${reportId}`
}

export function editReportHref(reportType: ListingType, reportId: string): string {
  return `${reportHref(reportType, reportId)}/edit`
}

export function adminEditReportHref(reportType: ListingType, reportId: string): string {
  return `/admin${editReportHref(reportType, reportId)}`
}
