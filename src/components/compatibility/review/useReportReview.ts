import { REPORT_KINDS } from '@/data/report-kinds'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { ApprovalStatus } from '@orm'
import { type ReviewDecision, type ReviewTarget } from './reviewSource'

/** Every action reports its own outcome and resolves to whether it worked. */
export function useReportReview(target: ReviewTarget) {
  const router = target.reportType === 'handheld' ? api.listings : api.pcListings
  const approveMutation = router.approve.useMutation()
  const rejectMutation = router.reject.useMutation()
  const resetMutation = router.resetToPending.useMutation()
  const label = REPORT_KINDS[target.reportType].label
  const reportId = target.reportId

  async function attempt(action: () => Promise<string>, failure: string) {
    try {
      toast.success(await action())
      return true
    } catch (error) {
      logger.error(`${failure}:`, error)
      toast.error(`${failure}: ${getErrorMessage(error)}`)
      return false
    }
  }

  function decide(decision: ReviewDecision, notes: string | undefined) {
    return decision === ApprovalStatus.APPROVED
      ? attempt(async () => {
          const result = await approveMutation.mutateAsync({ reportId })
          return result.status === ApprovalStatus.REJECTED
            ? `${label} rejected automatically because its author is banned.`
            : `${label} approved.`
        }, `Failed to approve ${label}`)
      : attempt(async () => {
          await rejectMutation.mutateAsync({ reportId, notes })
          return `${label} rejected.`
        }, `Failed to reject ${label}`)
  }

  function resetToPending() {
    return attempt(async () => {
      await resetMutation.mutateAsync({ reportId })
      return `${label} reset to pending.`
    }, `Failed to reset ${label}`)
  }

  return {
    decide,
    resetToPending,
    isDeciding: approveMutation.isPending || rejectMutation.isPending,
    isResetting: resetMutation.isPending,
  }
}
