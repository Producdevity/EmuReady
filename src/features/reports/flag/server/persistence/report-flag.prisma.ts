import { REPORT_PERFORMANCE_SELECT } from '@/features/reports/server/persistence/report.prisma'
import { type Prisma } from '@orm/client'

const NAMED_USER_SELECT = { id: true, name: true } as const

const HARDWARE_NAME_SELECT = {
  select: { modelName: true, brand: { select: { name: true } } },
} as const

const FLAG_FIELDS = {
  id: true,
  reason: true,
  status: true,
  description: true,
  reviewNotes: true,
  reviewedAt: true,
  createdAt: true,
  reportedBy: { select: NAMED_USER_SELECT },
  reviewedBy: { select: NAMED_USER_SELECT },
} as const

const FLAGGED_REPORT_FIELDS = {
  id: true,
  game: { select: { title: true } },
  emulator: { select: { name: true } },
  author: { select: NAMED_USER_SELECT },
} as const

const REVIEWED_REPORT_FIELDS = {
  status: true,
  notes: true,
  game: { select: { title: true, imageUrl: true, boxartUrl: true, bannerUrl: true } },
  performance: { select: REPORT_PERFORMANCE_SELECT },
  _count: { select: { reports: true } },
} as const

const REPORTER_WITH_EMAIL_SELECT = { select: { ...NAMED_USER_SELECT, email: true } } as const

export const HANDHELD_FLAG_SELECT = {
  ...FLAG_FIELDS,
  listing: { select: { ...FLAGGED_REPORT_FIELDS, device: HARDWARE_NAME_SELECT } },
} satisfies Prisma.ListingReportSelect

export const PC_FLAG_SELECT = {
  ...FLAG_FIELDS,
  pcListing: {
    select: { ...FLAGGED_REPORT_FIELDS, cpu: HARDWARE_NAME_SELECT, gpu: HARDWARE_NAME_SELECT },
  },
} satisfies Prisma.PcListingReportSelect

export const HANDHELD_MODERATION_FLAG_SELECT = {
  ...HANDHELD_FLAG_SELECT,
  reportedBy: REPORTER_WITH_EMAIL_SELECT,
  listing: { select: { ...HANDHELD_FLAG_SELECT.listing.select, ...REVIEWED_REPORT_FIELDS } },
} satisfies Prisma.ListingReportSelect

export const PC_MODERATION_FLAG_SELECT = {
  ...PC_FLAG_SELECT,
  reportedBy: REPORTER_WITH_EMAIL_SELECT,
  pcListing: { select: { ...PC_FLAG_SELECT.pcListing.select, ...REVIEWED_REPORT_FIELDS } },
} satisfies Prisma.PcListingReportSelect

export type HandheldFlag = Prisma.ListingReportGetPayload<{ select: typeof HANDHELD_FLAG_SELECT }>
export type PcFlag = Prisma.PcListingReportGetPayload<{ select: typeof PC_FLAG_SELECT }>
export type HandheldModerationFlag = Prisma.ListingReportGetPayload<{
  select: typeof HANDHELD_MODERATION_FLAG_SELECT
}>
export type PcModerationFlag = Prisma.PcListingReportGetPayload<{
  select: typeof PC_MODERATION_FLAG_SELECT
}>

const MODERATION_FIELDS = { id: true, reportedById: true, reason: true, status: true } as const

export const HANDHELD_FLAG_MODERATION_SELECT = {
  ...MODERATION_FIELDS,
  listing: {
    select: {
      id: true,
      status: true,
      authorId: true,
      gameId: true,
      emulatorId: true,
      deviceId: true,
    },
  },
} satisfies Prisma.ListingReportSelect

export const PC_FLAG_MODERATION_SELECT = {
  ...MODERATION_FIELDS,
  pcListing: {
    select: {
      id: true,
      status: true,
      authorId: true,
      gameId: true,
      emulatorId: true,
      cpuId: true,
      gpuId: true,
    },
  },
} satisfies Prisma.PcListingReportSelect

export const FLAG_STATUS_SELECT = { id: true, status: true } as const

const AUTHOR_FLAG_FIELDS = {
  id: true,
  reason: true,
  description: true,
  status: true,
  reviewNotes: true,
  createdAt: true,
  reportedBy: { select: { name: true } },
  reviewedBy: { select: { name: true } },
} as const

export const HANDHELD_AUTHOR_FLAG_SELECT = {
  ...AUTHOR_FLAG_FIELDS,
  listingId: true,
  listing: { select: { game: { select: { title: true } } } },
} satisfies Prisma.ListingReportSelect

export const PC_AUTHOR_FLAG_SELECT = {
  ...AUTHOR_FLAG_FIELDS,
  pcListingId: true,
  pcListing: { select: { game: { select: { title: true } } } },
} satisfies Prisma.PcListingReportSelect

export const FLAG_TARGET_SELECT = {
  authorId: true,
  status: true,
  emulatorId: true,
} satisfies Prisma.ListingSelect & Prisma.PcListingSelect
