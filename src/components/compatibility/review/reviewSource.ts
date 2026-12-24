import { type CompatibilityCustomFieldValue } from '@/components/compatibility/custom-fields'
import { type AuthorRiskProfile } from '@/schemas/authorRisk'
import { type ListingType } from '@/schemas/common'
import { type SubmissionRiskProfile } from '@/schemas/submissionRisk'
import { type PerformanceRank } from '@/types/api'
import { type ApprovalStatus } from '@orm'

export type ReviewDecision = typeof ApprovalStatus.APPROVED | typeof ApprovalStatus.REJECTED

export interface OpenReview<TReport> {
  report: TReport
  decision: ReviewDecision
}

interface HardwareBrandModel {
  brand: { name: string }
  modelName: string
}

interface ReviewSourceBase {
  authorId: string | null
  game: {
    title: string
    imageUrl: string | null
    system: { name: string }
  }
  emulator: { name: string }
  author?: { id: string; name: string | null } | null
  createdAt: Date
  performance: { rank: PerformanceRank; label: string; description: string | null } | null
  notes: string | null
  customFieldValues?: readonly CompatibilityCustomFieldValue[]
  authorRiskProfile?: AuthorRiskProfile | null
  submissionRiskProfile?: SubmissionRiskProfile | null
}

interface HandheldReviewSource extends ReviewSourceBase {
  device: HardwareBrandModel
}

interface PcReviewSource extends ReviewSourceBase {
  cpu: HardwareBrandModel
  gpu?: HardwareBrandModel | null
}

export type ReviewSource = HandheldReviewSource | PcReviewSource

export interface ReviewTarget {
  reportType: ListingType
  reportId: string
}
