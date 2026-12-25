import { type ApprovalStatus } from '@orm'

/** What the lists of waiting and of reviewed games have in common. */
export interface ReviewedGame {
  id: string
  title: string
  status: ApprovalStatus
  imageUrl: string | null
  boxartUrl: string | null
  bannerUrl: string | null
  tgdbGameId: number | null
  metadata?: unknown
  isErotic: boolean
  submittedAt: Date | null
  system: { id: string; name: string; key?: string | null; tgdbPlatformId?: number | null }
  submitter?: { id: string; name: string | null; email?: string } | null
}
