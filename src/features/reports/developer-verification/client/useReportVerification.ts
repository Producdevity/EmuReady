import { useConfirmDialog } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type ListingType } from '@/schemas/common'
import getErrorMessage from '@/utils/getErrorMessage'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'

interface VerifiableReport {
  id: string
  emulatorId: string
  authorId: string | null
  developerVerifications: { id: string; developer: { id: string } }[]
}

export function useReportVerification(
  reportType: ListingType,
  report: VerifiableReport,
  viewer: { id: string; role: Role } | null | undefined,
) {
  const confirm = useConfirmDialog()
  const isEligible =
    roleIncludesRole(viewer?.role, Role.DEVELOPER) && report.authorId !== viewer?.id
  const developerQuery = api.emulators.getVerifiedDeveloper.useQuery(
    { emulatorId: report.emulatorId },
    { enabled: isEligible },
  )
  const router = reportType === 'handheld' ? api.listings : api.pcListings
  const verifyMutation = router.verify.useMutation()
  const removeMutation = router.removeVerification.useMutation()
  const ownVerification = report.developerVerifications.find(
    (verification) => verification.developer.id === viewer?.id,
  )

  async function verify(notes: string | undefined) {
    try {
      await verifyMutation.mutateAsync({ reportId: report.id, notes })
      toast.success('Report verified')
      return true
    } catch (error) {
      toast.error(`Failed to verify the report: ${getErrorMessage(error)}`)
      return false
    }
  }

  async function remove(verificationId: string) {
    const confirmed = await confirm({
      title: 'Remove Verification',
      description: `Remove your verification from this ${REPORT_KINDS[reportType].noun}?`,
      confirmText: 'Remove',
      confirmVariant: 'danger',
    })
    if (!confirmed) return false

    try {
      await removeMutation.mutateAsync({ verificationId })
      toast.success('Verification removed')
      return true
    } catch (error) {
      toast.error(`Failed to remove the verification: ${getErrorMessage(error)}`)
      return false
    }
  }

  return {
    canVerify: isEligible && Boolean(developerQuery.data),
    ownVerificationId: ownVerification?.id ?? null,
    verify,
    remove,
    isVerifying: verifyMutation.isPending,
    isRemoving: removeMutation.isPending,
  }
}
