'use client'

import {
  BadgeCheck,
  BadgeX,
  Bell,
  BellOff,
  Check,
  FileCog,
  RotateCcw,
  ShieldUser,
  Trash2,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { ReviewReportDialog, useReportReview } from '@/components/compatibility/review'
import { ActionMenu, ActionMenuGroup, ActionMenuItem, useConfirmDialog } from '@/components/ui'
import { EmulatorConfigDialog } from '@/features/reports/config/client/EmulatorConfigDialog'
import { useCanViewConfig } from '@/features/reports/config/client/useCanViewConfig'
import { DeleteReportDialog } from '@/features/reports/delete/client/DeleteReportDialog'
import { useReportDeletion } from '@/features/reports/delete/client/useReportDeletion'
import {
  canDeleteReport,
  canManageDeletedReports,
  isAuthorNotifiedOfDeletion,
} from '@/features/reports/delete/shared/report-delete.rules'
import { useReportVerification } from '@/features/reports/developer-verification/client/useReportVerification'
import { VerifyReportDialog } from '@/features/reports/developer-verification/client/VerifyReportDialog'
import { useReportMute } from '@/features/reports/mute/client/useReportMute'
import { roleIncludesRole } from '@/utils/permission-system'
import { ApprovalStatus, Role } from '@orm'
import { ModeratorInfoDialog } from './ModeratorInfoDialog'
import { type ReportPart, type Viewer } from './report'

type MenuDialog =
  | typeof ApprovalStatus.APPROVED
  | typeof ApprovalStatus.REJECTED
  | 'verify'
  | 'config'
  | 'moderatorInfo'
  | 'delete'

interface Props extends ReportPart {
  viewer: Viewer | undefined
  onChanged: () => void
  onDeleted: () => void
}

export function ReportMenu(props: Props) {
  const { reportType, report, viewer, onChanged, onDeleted } = props
  const [dialog, setDialog] = useState<MenuDialog | null>(null)
  const confirm = useConfirmDialog()
  const mute = useReportMute(reportType, report.id)
  const verification = useReportVerification(reportType, report, viewer)
  const review = useReportReview({ reportType, reportId: report.id })
  const deletion = useReportDeletion(reportType)
  const canViewConfig = useCanViewConfig(report.emulator, viewer)

  const { ownVerificationId } = verification

  const isActive = report.deletion === null
  const isModerator = roleIncludesRole(viewer?.role, Role.MODERATOR)
  const canReview = isModerator || roleIncludesRole(viewer?.role, Role.DEVELOPER)
  const isPending = report.status === ApprovalStatus.PENDING

  const hasMute = isActive && mute.canMute
  const hasDelete = isActive && canDeleteReport(report, viewer)
  const hasVerify = isActive && verification.canVerify
  const hasConfig = isActive && canViewConfig
  const hasDecision = isActive && canReview && isPending
  const hasReset = isActive && isModerator && !isPending

  const hasDeveloperItems = hasVerify || hasConfig
  const hasReviewItems = hasDecision || hasReset || isModerator
  if (!hasMute && !hasDelete && !hasDeveloperItems && !hasReviewItems) return null

  const close = () => setDialog(null)

  async function runAndRefresh(action: Promise<boolean>) {
    if (!(await action)) return
    close()
    onChanged()
  }

  async function deleteOwnReport() {
    const confirmed = await confirm({
      title: 'Delete Compatibility Report',
      description: "Your report will be deleted. You can't undo this.",
      confirmText: 'Delete',
      confirmVariant: 'danger',
    })
    if (!confirmed) return
    if (await deletion.remove({ id: report.id }, { canUndo: false })) onDeleted()
  }

  return (
    <>
      <ActionMenu label="More actions" className="size-10 rounded-lg">
        {hasMute && (
          <ActionMenuItem
            icon={mute.isMuted ? Bell : BellOff}
            label={mute.isMuted ? 'Unmute notifications' : 'Mute notifications'}
            onSelect={mute.toggle}
            disabled={mute.isSaving}
          />
        )}

        {hasDeveloperItems && (
          <ActionMenuGroup label="Emulator developer">
            {hasVerify &&
              (ownVerificationId ? (
                <ActionMenuItem
                  icon={BadgeX}
                  label="Remove verification"
                  onSelect={() => void runAndRefresh(verification.remove(ownVerificationId))}
                  disabled={verification.isRemoving}
                />
              ) : (
                <ActionMenuItem
                  icon={BadgeCheck}
                  label="Verify report"
                  onSelect={() => setDialog('verify')}
                />
              ))}
            {hasConfig && (
              <ActionMenuItem
                icon={FileCog}
                label="Emulator config"
                onSelect={() => setDialog('config')}
              />
            )}
          </ActionMenuGroup>
        )}

        {hasReviewItems && (
          <ActionMenuGroup label="Moderation">
            {hasDecision && (
              <>
                <ActionMenuItem
                  icon={Check}
                  label="Approve"
                  onSelect={() => setDialog(ApprovalStatus.APPROVED)}
                />
                <ActionMenuItem
                  icon={X}
                  label="Reject"
                  onSelect={() => setDialog(ApprovalStatus.REJECTED)}
                />
              </>
            )}
            {hasReset && (
              <ActionMenuItem
                icon={RotateCcw}
                label="Reset to pending"
                onSelect={() => void runAndRefresh(review.resetToPending())}
                disabled={review.isResetting}
              />
            )}
            {isModerator && (
              <ActionMenuItem
                icon={ShieldUser}
                label="Moderator info"
                onSelect={() => setDialog('moderatorInfo')}
              />
            )}
          </ActionMenuGroup>
        )}

        {hasDelete && (
          <ActionMenuItem
            icon={Trash2}
            label="Delete"
            isDanger
            onSelect={() =>
              canManageDeletedReports(viewer?.permissions)
                ? setDialog('delete')
                : void deleteOwnReport()
            }
            disabled={deletion.isDeleting}
          />
        )}
      </ActionMenu>

      {(dialog === ApprovalStatus.APPROVED || dialog === ApprovalStatus.REJECTED) && (
        <ReviewReportDialog
          reportType={reportType}
          report={report}
          decision={dialog}
          isSubmitting={review.isDeciding}
          onClose={close}
          onSubmit={(notes) => void runAndRefresh(review.decide(dialog, notes))}
        />
      )}
      {dialog === 'verify' && (
        <VerifyReportDialog
          reportType={reportType}
          isVerifying={verification.isVerifying}
          onClose={close}
          onVerify={(notes) => void runAndRefresh(verification.verify(notes))}
        />
      )}
      {dialog === 'config' && (
        <EmulatorConfigDialog reportType={reportType} reportId={report.id} onClose={close} />
      )}
      {dialog === 'moderatorInfo' && (
        <ModeratorInfoDialog reportType={reportType} reportId={report.id} onClose={close} />
      )}
      {dialog === 'delete' && (
        <DeleteReportDialog
          report={report}
          isAuthorNotified={isAuthorNotifiedOfDeletion(report.authorId, viewer?.id)}
          isDeleting={deletion.isDeleting}
          onClose={close}
          onDelete={async (details) => {
            if (!(await deletion.remove({ id: report.id, ...details }, { canUndo: true }))) return
            close()
            onDeleted()
          }}
        />
      )}
    </>
  )
}
