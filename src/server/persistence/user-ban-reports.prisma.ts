import { type Prisma } from '@orm/client'

export const USER_BAN_REPORTS_LIMIT = 200

const NAMED_USER_SELECT = { select: { id: true, name: true } } as const

const REPORTED_REPORT_SELECT = {
  select: { id: true, game: { select: { id: true, title: true } } },
} as const

export const AUTHOR_LISTING_REPORT_INCLUDE = {
  reportedBy: NAMED_USER_SELECT,
  reviewedBy: NAMED_USER_SELECT,
  listing: REPORTED_REPORT_SELECT,
} satisfies Prisma.ListingReportInclude

export const AUTHOR_PC_LISTING_REPORT_INCLUDE = {
  reportedBy: NAMED_USER_SELECT,
  reviewedBy: NAMED_USER_SELECT,
  pcListing: REPORTED_REPORT_SELECT,
} satisfies Prisma.PcListingReportInclude
