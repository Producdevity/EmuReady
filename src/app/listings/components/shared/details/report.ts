import { type ListingType } from '@/schemas/common'
import { type RouterOutput } from '@/types/trpc'

export type DetailedReport = NonNullable<
  RouterOutput['listings']['byId'] | RouterOutput['pcListings']['byId']
>

export type Viewer = RouterOutput['users']['me']

export interface ReportPart {
  reportType: ListingType
  report: DetailedReport
}
