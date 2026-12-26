'use client'

import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { type ReactNode, useEffect } from 'react'
import { VoteButtons } from '@/app/listings/components/shared/voting/VoteButtons'
import { VoteReminderBanner } from '@/app/listings/components/shared/voting/VoteReminderBanner'
import CommunitySupportBanner from '@/components/banners/CommunitySupportBanner'
import { REPORT_KINDS } from '@/data/report-kinds'
import { ReportCommentThread } from '@/features/reports/comments/client/ReportCommentThread'
import { canEraseDeletedReports } from '@/features/reports/delete/shared/report-delete.rules'
import { useUserBlockActions } from '@/features/user-blocks/client/hooks/useUserBlockActions'
import { useIsVisitor } from '@/hooks/useIsVisitor'
import { afterQueriesRender } from '@/lib/after-queries-render'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { roleIncludesRole } from '@/utils/permission-system'
import { ApprovalStatus, Role } from '@orm'
import { type ReportPart } from './report'
import { ReportActions } from './ReportActions'
import { ReportFacts } from './ReportFacts'
import { ReportHeading } from './ReportHeading'
import { ReportNote } from './ReportNote'
import { ReportSettings } from './ReportSettings'
import { ReportVerdict } from './ReportVerdict'

const DeletedReportBanner = dynamic(() =>
  import('@/features/reports/delete/client/DeletedReportBanner').then(
    (mod) => mod.DeletedReportBanner,
  ),
)
const PendingReportNotice = dynamic(() =>
  import('./PendingReportNotice').then((mod) => mod.PendingReportNotice),
)

interface Props extends ReportPart {
  /** What the verdict is about: the device, or the graphics card of a PC. */
  hardwareName: ReactNode
  hardwareDetail: ReactNode
  ownHardwareText?: string | null
  comparison?: ReactNode
  deviceName?: string
}

export function ReportDetails(props: Props) {
  const { reportType, report, deviceName } = props
  const navigation = useRouter()
  const utils = api.useUtils()
  const isVisitor = useIsVisitor()
  const viewer = api.users.me.useQuery(undefined, { enabled: !isVisitor }).data
  const blockActions = useUserBlockActions()
  const isOwnReport = viewer?.id !== undefined && viewer.id === report.authorId
  const isHandheld = reportType === 'handheld'
  const router = isHandheld ? api.listings : api.pcListings
  const cache = isHandheld ? utils.listings : utils.pcListings

  const refresh = () =>
    Promise.all([
      cache.byId.invalidate({ id: report.id }),
      cache.moderatorInfo.invalidate({ id: report.id }),
    ]).catch((error: unknown) => {
      logger.error('[ReportDetails] refresh failed:', error)
    })
  const refreshMute = () => {
    utils.reportMute.get
      .invalidate({ kind: reportType, reportId: report.id })
      .catch((error: unknown) => {
        logger.error('[ReportDetails] mute refresh failed:', error)
      })
  }
  const leave = () => navigation.push(REPORT_KINDS[reportType].path)

  const voteMutation = router.vote.useMutation({
    onSuccess: () => refresh().then(afterQueriesRender),
    onError: (error) => {
      logger.error('[ReportDetails] vote failed:', error, { reportId: report.id })
      toast.error(`Failed to vote: ${getErrorMessage(error)}`)
    },
  })

  const emulatorName = report.emulator.name
  const systemName = report.game.system.name
  const performance = report.performance
  const performanceLabel = performance.label
  useEffect(() => {
    trackEvent('report_view', {
      report_type: reportType,
      emulator_name: emulatorName,
      system_name: systemName,
      device_name: deviceName,
      performance_label: performanceLabel,
    })
  }, [report.id, reportType, emulatorName, systemName, deviceName, performanceLabel])

  return (
    <div className="page-width pt-5 pb-16 desk:pt-7">
      {report.deletion && (
        <DeletedReportBanner
          reportType={reportType}
          reportId={report.id}
          deletion={report.deletion}
          canErase={canEraseDeletedReports(viewer?.permissions)}
          onErased={leave}
        />
      )}

      {viewer && !report.deletion && report.status === ApprovalStatus.PENDING && (
        <PendingReportNotice
          reportType={reportType}
          report={report}
          canReview={roleIncludesRole(viewer.role, Role.DEVELOPER)}
          onChanged={() => void refresh()}
        />
      )}

      {/* On a phone both columns become one, with the actions between the votes and the comments. */}
      <div className="flex flex-col gap-4 desk:grid desk:grid-cols-[minmax(0,26.25rem)_minmax(0,1fr)] desk:items-start desk:gap-8">
        <div className="max-desk:contents desk:space-y-4">
          <ReportHeading
            reportType={reportType}
            report={report}
            isStatusShown={roleIncludesRole(viewer?.role, Role.MODERATOR)}
          />
          <ReportVerdict
            performance={report.performance}
            hardwareName={props.hardwareName}
            hardwareDetail={props.hardwareDetail}
            ownHardwareText={props.ownHardwareText ?? null}
          />
          {props.comparison}
          <ReportFacts reportType={reportType} report={report} />
          <div className="max-desk:order-1">
            <ReportActions
              reportType={reportType}
              report={report}
              viewer={viewer}
              onChanged={() => void refresh()}
              onFlagged={() => {
                void refresh()
                refreshMute()
              }}
              onDeleted={leave}
            />
          </div>
        </div>

        <div className="min-w-0 max-desk:contents desk:space-y-9">
          {report.notes?.trim() && (
            <div className="max-desk:mt-3">
              <ReportNote note={report.notes} />
            </div>
          )}
          <div className="empty:hidden max-desk:mt-3">
            <ReportSettings fieldValues={report.customFieldValues} />
          </div>
          {!report.deletion && (
            <>
              <VoteButtons
                gameId={report.gameId}
                isOwnReport={isOwnReport}
                reportType={reportType}
                currentVote={report.userVote ?? null}
                upVoteCount={report.upVotes}
                totalVotes={report.totalVotes}
                onVote={(value) => voteMutation.mutateAsync({ reportId: report.id, value })}
                isLoading={voteMutation.isPending}
                className="max-desk:mt-3"
              />
              <div className="space-y-9 max-desk:order-2 max-desk:mt-3">
                <CommunitySupportBanner variant="detail" />
                <ReportCommentThread
                  reportType={reportType}
                  reportId={report.id}
                  reportOwnerId={report.authorId}
                  emulatorId={report.emulatorId}
                  onCommentsChange={refreshMute}
                  onBlockUser={(author) => {
                    blockActions.block(author).catch((error: unknown) => {
                      logger.error('[ReportDetails] block failed:', error)
                    })
                  }}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {!report.deletion && !isOwnReport && (
        <VoteReminderBanner
          reportId={report.id}
          currentVote={report.userVote ?? null}
          onVote={(value) => voteMutation.mutate({ reportId: report.id, value })}
          isLoading={voteMutation.isPending}
        />
      )}
    </div>
  )
}
