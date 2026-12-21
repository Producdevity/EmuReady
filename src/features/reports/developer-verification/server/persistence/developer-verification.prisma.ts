import { type ListingType } from '@/schemas/common'
import { TrustAction, Prisma } from '@orm'

export interface VerificationTarget {
  reportType: ListingType
  reportId: string
  developerId: string
}

const REPORT_SELECT = {
  id: true,
  authorId: true,
  emulatorId: true,
  emulator: { select: { name: true } },
} as const

export const HANDHELD_REPORT_SELECT = REPORT_SELECT satisfies Prisma.ListingSelect
export const PC_REPORT_SELECT = REPORT_SELECT satisfies Prisma.PcListingSelect

const VERIFICATION_SELECT = {
  id: true,
  verifiedBy: true,
  verifiedAt: true,
  notes: true,
  developer: { select: { id: true, name: true, profileImage: true } },
} as const

export const HANDHELD_VERIFICATION_SELECT = {
  ...VERIFICATION_SELECT,
  listingId: true,
  listing: { select: { authorId: true } },
} satisfies Prisma.ListingDeveloperVerificationSelect

export const PC_VERIFICATION_SELECT = {
  ...VERIFICATION_SELECT,
  pcListingId: true,
  pcListing: { select: { authorId: true } },
} satisfies Prisma.PcListingDeveloperVerificationSelect

export type HandheldVerificationRecord = Prisma.ListingDeveloperVerificationGetPayload<{
  select: typeof HANDHELD_VERIFICATION_SELECT
}>
export type PcVerificationRecord = Prisma.PcListingDeveloperVerificationGetPayload<{
  select: typeof PC_VERIFICATION_SELECT
}>

export const MOBILE_REPORT_VERIFICATIONS_INCLUDE = {
  developer: { select: { id: true, name: true, profileImage: true } },
} satisfies Prisma.ListingDeveloperVerificationInclude

export const MOBILE_DEVELOPER_VERIFICATIONS_INCLUDE = {
  listing: {
    include: {
      game: { select: { title: true } },
      emulator: { select: { name: true } },
      device: { include: { brand: { select: { name: true } } } },
    },
  },
} satisfies Prisma.ListingDeveloperVerificationInclude

export const VERIFICATION_ORDER = [
  { verifiedAt: Prisma.SortOrder.desc },
  { id: Prisma.SortOrder.desc },
] satisfies Prisma.ListingDeveloperVerificationOrderByWithRelationInput[]

const DEVELOPER_VERIFICATION_TRUST_SOURCE = 'developer_verification'

function reportIdKey(reportType: ListingType) {
  return reportType === 'handheld' ? 'listingId' : 'pcListingId'
}

export function verificationTrustMetadata(target: VerificationTarget) {
  return {
    [reportIdKey(target.reportType)]: target.reportId,
    verifiedBy: target.developerId,
    source: DEVELOPER_VERIFICATION_TRUST_SOURCE,
  }
}

// Award entries written before the source key existed match on report and developer alone.
export function verificationTrustWhere(
  authorId: string,
  target: VerificationTarget,
): Prisma.TrustActionLogWhereInput {
  return {
    userId: authorId,
    AND: [
      { metadata: { path: [reportIdKey(target.reportType)], equals: target.reportId } },
      { metadata: { path: ['verifiedBy'], equals: target.developerId } },
      {
        OR: [
          { action: TrustAction.LISTING_DEVELOPER_VERIFIED },
          {
            action: TrustAction.ADMIN_ADJUSTMENT_NEGATIVE,
            metadata: { path: ['source'], equals: DEVELOPER_VERIFICATION_TRUST_SOURCE },
          },
        ],
      },
    ],
  }
}
