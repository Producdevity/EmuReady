'use client'

import { Button, Modal } from '@/components/ui'
import { useEmulatorLogos } from '@/hooks'
import { CustomFieldsApprovalSection } from './CustomFieldsApprovalSection'
import { EmulatorInfoSection } from './EmulatorInfoSection'
import { GameInfoSection } from './GameInfoSection'
import { HardwareSection } from './HardwareSection'
import { NotesSection } from './NotesSection'
import { PerformanceSection } from './PerformanceSection'
import { RejectionNotesInput } from './RejectionNotesInput'
import { CompatibilityReportReviewDecision, type CompatibilityReportReviewItem } from './reviewItem'
import { ReviewRiskWarningBanner } from './ReviewRiskWarningBanner'
import { UserInfoSection } from './UserInfoSection'

interface Props {
  isOpen: boolean
  onClose: () => void
  decision: CompatibilityReportReviewDecision
  reportLabel: string
  report: CompatibilityReportReviewItem
  rejectionNotes: string
  onRejectionNotesChange: (notes: string) => void
  onSubmit: () => void | Promise<void>
  isSubmitting: boolean
}

export function CompatibilityReportReviewModal(props: Props) {
  const emulatorLogos = useEmulatorLogos()
  const hasRisk =
    Boolean(props.report.authorRiskProfile?.highestSeverity) ||
    Boolean(props.report.submissionRiskProfile?.highestSeverity)
  const actionText =
    props.decision === CompatibilityReportReviewDecision.APPROVED ? 'Approve' : 'Reject'
  const modalTitle = `${actionText} ${props.reportLabel}: ${props.report.game.title}`

  const buttonVariant =
    props.decision === CompatibilityReportReviewDecision.REJECTED
      ? 'danger'
      : hasRisk
        ? 'destructive'
        : 'default'

  const buttonText =
    props.decision === CompatibilityReportReviewDecision.REJECTED
      ? 'Confirm Rejection'
      : hasRisk
        ? 'Approve Anyway'
        : 'Confirm Approval'

  return (
    <Modal isOpen={props.isOpen} onClose={props.onClose} title={modalTitle} size="lg">
      <div className="space-y-4">
        <ReviewRiskWarningBanner
          authorRiskProfile={props.report.authorRiskProfile}
          submissionRiskProfile={props.report.submissionRiskProfile}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <GameInfoSection game={props.report.game} />
          <HardwareSection hardware={props.report.hardware} />
          <EmulatorInfoSection
            emulator={props.report.emulator}
            showLogo={emulatorLogos.isHydrated && emulatorLogos.showEmulatorLogos}
          />
          <UserInfoSection author={props.report.author} createdAt={props.report.createdAt} />
        </div>

        <PerformanceSection performance={props.report.performance} />
        <NotesSection notes={props.report.notes} />
        <CustomFieldsApprovalSection fieldValues={props.report.customFieldValues} />

        {props.decision === CompatibilityReportReviewDecision.REJECTED && (
          <RejectionNotesInput
            id="rejectionNotes"
            value={props.rejectionNotes}
            onChange={props.onRejectionNotesChange}
          />
        )}

        <div className="flex justify-end space-x-3 pt-4 border-t dark:border-gray-700 mt-6">
          <Button variant="ghost" onClick={props.onClose} disabled={props.isSubmitting}>
            Cancel
          </Button>
          <Button
            variant={buttonVariant}
            onClick={props.onSubmit}
            isLoading={props.isSubmitting}
            disabled={props.isSubmitting}
          >
            {buttonText}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
