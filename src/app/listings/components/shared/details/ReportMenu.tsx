'use client'

import {
  BadgeCheck,
  BadgeX,
  Bell,
  BellOff,
  FileCog,
  Flag,
  RotateCcw,
  ShieldUser,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
import { useReportReview } from '@/components/compatibility/review'
import {
  ActionMenu,
  ActionMenuGroup,
  ActionMenuItem,
  DialogPresence,
  useConfirmDialog,
} from '@/components/ui'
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
import { FlagReportDialog } from '@/features/reports/flag/client/components/FlagReportDialog'
import { useReportMute } from '@/features/reports/mute/client/useReportMute'
import { roleIncludesRole } from '@/utils/permission-system'
import { ApprovalStatus, Role } from '@orm'
import { ModeratorInfoDialog } from './ModeratorInfoDialog'
import { type ReportPart, type Viewer } from './report'

type MenuDialog = 'flag' | 'verify' | 'config' | 'moderatorInfo' | 'delete'

interface Props extends ReportPart {
  viewer: Viewer | undefined
  onChanged: () => void
  onFlagged: () => void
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

  const canFlag =
    isActive && viewer !== undefined && viewer !== null && viewer.id !== report.authorId
  const hasMute = isActive && mute.canMute
  const hasDelete = isActive && canDeleteReport(report, viewer)
  const hasVerify = isActive && verification.canVerify
  const hasConfig = isActive && canViewConfig
  const hasReset = isActive && isModerator && report.status !== ApprovalStatus.PENDING

  const hasDeveloperItems = hasVerify || hasConfig
  if (!canFlag && !hasMute && !hasDelete && !hasDeveloperItems && !isModerator) return null

  const close = () => setDialog(null)

  async function runAndRefresh(action: Promise<boolean>) {
    if (!(await action)) return
    close()
    onChanged()
  }

  async function deleteOwnReport() {
    const confirmed = await confirm({
      title: 'Delete this report?',
      description: "The report leaves the site right away. You can't bring it back.",
      confirmText: 'Delete report',
      cancelText: 'Keep report',
      confirmVariant: 'danger',
    })
    if (!confirmed) return
    if (await deletion.remove({ id: report.id }, { canUndo: false })) onDeleted()
  }

  function renderDialog() {
    switch (dialog) {
      case 'flag':
        return (
          <FlagReportDialog
            reportType={reportType}
            reportId={report.id}
            onClose={close}
            onSuccess={() => {
              close()
              props.onFlagged()
            }}
          />
        )
      case 'verify':
        return (
          <VerifyReportDialog
            reportType={reportType}
            isVerifying={verification.isVerifying}
            onClose={close}
            onVerify={(notes) => void runAndRefresh(verification.verify(notes))}
          />
        )
      case 'config':
        return <EmulatorConfigDialog reportType={reportType} reportId={report.id} onClose={close} />
      case 'moderatorInfo':
        return <ModeratorInfoDialog reportType={reportType} reportId={report.id} onClose={close} />
      case 'delete':
        return (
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
        )
      case null:
        return null
    }
  }

  return (
    <>
      <ActionMenu label="More actions" className="size-10 rounded-lg max-desk:flex-none!">
        {hasMute && (
          <ActionMenuItem
            icon={mute.isMuted ? Bell : BellOff}
            label={mute.isMuted ? 'Unmute notifications' : 'Mute notifications'}
            onSelect={mute.toggle}
            disabled={mute.isSaving}
          />
        )}
        {canFlag && (
          <ActionMenuItem icon={Flag} label="Flag report" onSelect={() => setDialog('flag')} />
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

        {isModerator && (
          <ActionMenuGroup label="Moderation">
            {hasReset && (
              <ActionMenuItem
                icon={RotateCcw}
                label="Reset to pending"
                onSelect={() => void runAndRefresh(review.resetToPending())}
                disabled={review.isResetting}
              />
            )}
            <ActionMenuItem
              icon={ShieldUser}
              label="Moderator info"
              onSelect={() => setDialog('moderatorInfo')}
            />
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

      <DialogPresence>{renderDialog()}</DialogPresence>
    </>
  )
}
