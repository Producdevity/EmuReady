'use client'

import { useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { VoteButtons } from '@/app/listings/components/shared/voting/VoteButtons'
import { VoteReminderBanner } from '@/app/listings/components/shared/voting/VoteReminderBanner'
import CommunitySupportBanner from '@/components/banners/CommunitySupportBanner'
import { RatingRail, Verdict } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { ReportCommentThread } from '@/features/reports/comments/client/ReportCommentThread'
import { DeletedReportBanner } from '@/features/reports/delete/client/DeletedReportBanner'
import { canEraseDeletedReports } from '@/features/reports/delete/shared/report-delete.rules'
import { useUserBlockActions } from '@/features/user-blocks/client/hooks/useUserBlockActions'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import { type ReportPart } from './report'
import { ReportActions } from './ReportActions'
import { ReportFacts } from './ReportFacts'
import { ReportHeading } from './ReportHeading'
import { ReportNote } from './ReportNote'
import { ReportSettings } from './ReportSettings'

interface Props extends ReportPart {
  /** What the verdict is about: the device, or the graphics card of a PC. */
  hardwareName: string
  hardware: ReactNode
  deviceName?: string
}

export function ReportDetails(props: Props) {
  const { reportType, report, deviceName } = props
  const navigation = useRouter()
  const utils = api.useUtils()
  const viewer = api.users.me.useQuery().data
  const blockActions = useUserBlockActions()
  const isHandheld = reportType === 'handheld'
  const router = isHandheld ? api.listings : api.pcListings
  const cache = isHandheld ? utils.listings : utils.pcListings

  const refresh = () => {
    Promise.all([
      cache.byId.invalidate({ id: report.id }),
      cache.moderatorInfo.invalidate({ id: report.id }),
    ]).catch((error: unknown) => {
      logger.error('[ReportDetails] refresh failed:', error)
    })
  }
  const refreshMute = () => {
    utils.reportMute.get
      .invalidate({ kind: reportType, reportId: report.id })
      .catch((error: unknown) => {
        logger.error('[ReportDetails] mute refresh failed:', error)
      })
  }
  const leave = () => navigation.push(REPORT_KINDS[reportType].path)

  const voteMutation = router.vote.useMutation({
    onSuccess: refresh,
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

      <div className="grid gap-9 desk:grid-cols-[minmax(0,26.25rem)_minmax(0,1fr)] desk:gap-8">
        <div className="min-w-0">
          <ReportHeading
            reportType={reportType}
            report={report}
            isStatusShown={roleIncludesRole(viewer?.role, Role.MODERATOR)}
          />

          <div className="rounded-card bg-well p-4.5 shadow-sunken">
            <p className="text-sm text-soft">On {props.hardwareName}</p>
            <Verdict label={performance.label} rank={performance.rank} />
            <RatingRail rank={performance.rank} className="mt-3" />
            {performance.description && <p className="mt-3">{performance.description}</p>}
          </div>

          <ReportFacts report={report} hardware={props.hardware} />

          {!report.deletion && (
            <VoteButtons
              reportType={reportType}
              currentVote={report.userVote ?? null}
              upVoteCount={report.upVotes}
              totalVotes={report.totalVotes}
              onVote={(value) => voteMutation.mutateAsync({ reportId: report.id, value })}
              isLoading={voteMutation.isPending}
            />
          )}

          <ReportActions
            reportType={reportType}
            report={report}
            viewer={viewer}
            onChanged={refresh}
            onFlagged={() => {
              refresh()
              refreshMute()
            }}
            onDeleted={leave}
          />
        </div>

        <div className="min-w-0 space-y-10">
          {report.notes?.trim() && <ReportNote note={report.notes} />}
          <ReportSettings fieldValues={report.customFieldValues} />
          {!report.deletion && (
            <>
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
            </>
          )}
        </div>
      </div>

      {!report.deletion && (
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
