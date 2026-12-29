import { REPORT_KINDS } from '@/data/report-kinds'
import { type ListingType } from '@/schemas/common'

export function addReportHref(type: ListingType, gameId?: string): string {
  return `${REPORT_KINDS[type].path}/new${gameId ? `?gameId=${encodeURIComponent(gameId)}` : ''}`
}
