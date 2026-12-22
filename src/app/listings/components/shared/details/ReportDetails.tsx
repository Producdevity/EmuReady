'use client'

import { motion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import ViewConfigButton from '@/app/listings/[id]/components/ViewConfigButton'
import { CustomFieldsSection } from '@/app/listings/components/shared/CustomFieldsSection'
import { EditReportButton } from '@/app/listings/components/shared/edit/EditReportButton'
import { NotesSection } from '@/app/listings/components/shared/NotesSection'
import { VoteButtons } from '@/app/listings/components/shared/voting/VoteButtons'
import { VoteReminderBanner } from '@/app/listings/components/shared/voting/VoteReminderBanner'
import { GameImage } from '@/app/listings/shared/components'
import CommunitySupportBanner from '@/components/banners/CommunitySupportBanner'
import { CompatibilityReportApprovalActions } from '@/components/compatibility/review'
import { Button, Card } from '@/components/ui'
import { VerifyReportButton } from '@/components/verify/VerifyReportButton'
import { REPORT_KINDS } from '@/data/report-kinds'
import BookmarkButton from '@/features/bookmarks/client/components/BookmarkButton'
import { ReportCommentThread } from '@/features/reports/comments/client/ReportCommentThread'
import { DeletedReportBanner } from '@/features/reports/delete/client/DeletedReportBanner'
import { canEraseDeletedReports } from '@/features/reports/delete/shared/report-delete.rules'
import { FlagReportButton } from '@/features/reports/flag/client/components/FlagReportButton'
import { ReportMuteButton } from '@/features/reports/mute/client/ReportMuteButton'
import { useUserBlockActions } from '@/features/user-blocks/client/hooks/useUserBlockActions'
import { trackEvent, type ReportType } from '@/lib/analytics'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import { ActionButtonsStack } from './ActionButtonsStack'
import { AuthorPanel } from './AuthorPanel'
import { DeleteReportButton } from './DeleteReportButton'
import { DetailFieldRow } from './DetailFieldRow'
import { DetailsHeader } from './DetailsHeader'
import { DetailsHeaderBadges } from './DetailsHeaderBadges'
import { ModeratorInfoPanel } from './ModeratorInfoPanel'
import { VotingSection } from './VotingSection'

type Report = NonNullable<RouterOutput['listings']['byId'] | RouterOutput['pcListings']['byId']>

interface HardwareField {
  id: string
  icon: ReactNode
  label: string
  value: string
}

interface Props {
  reportType: ReportType
  report: Report
  hardwareTitle: string
  hardware: HardwareField[]
  deviceName?: string
}

export function ReportDetails(props: Props) {
  const navigation = useRouter()
  const utils = api.useUtils()
  const currentUserQuery = api.users.me.useQuery()
  const blockActions = useUserBlockActions()
  const report = props.report
  const viewer = currentUserQuery.data
  const isModerator = roleIncludesRole(viewer?.role, Role.MODERATOR)
  const viewerVerification = report.developerVerifications.find(
    (verification) => verification.developer.id === viewer?.id,
  )
  const isHandheld = props.reportType === 'handheld'
  const router = isHandheld ? api.listings : api.pcListings
  const cache = isHandheld ? utils.listings : utils.pcListings
  const listHref = REPORT_KINDS[props.reportType].path
  const refresh = () => {
    Promise.all([
      cache.byId.invalidate({ id: report.id }),
      cache.moderatorInfo.invalidate({ id: report.id }),
    ]).catch((error: unknown) => {
      logger.error('[ReportDetails] refresh failed:', error)
    })
  }
  const voteMutation = router.vote.useMutation({
    onSuccess: refresh,
    onError: (error) => {
      logger.error('[ReportDetails] vote failed:', error, { reportId: report.id })
      toast.error(`Failed to vote: ${getErrorMessage(error)}`)
    },
  })

  const refreshMute = () => {
    utils.reportMute.get
      .invalidate({ kind: props.reportType, reportId: report.id })
      .catch((error: unknown) => {
        logger.error('[ReportDetails] mute refresh failed:', error)
      })
  }

  const reportType = props.reportType
  const deviceName = props.deviceName
  const emulatorName = report.emulator.name
  const systemName = report.game.system.name
  const performanceLabel = report.performance.label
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
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-indigo-50 dark:from-gray-900 dark:to-indigo-950 py-4 lg:py-10 px-4 overflow-x-hidden">
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="mx-auto w-full max-w-5xl"
      >
        <div className="mb-6">
          <Button
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigation.back()}
            className="mb-4"
          >
            Back
          </Button>
        </div>

        {report.deletion ? (
          <DeletedReportBanner
            reportType={props.reportType}
            reportId={report.id}
            deletion={report.deletion}
            canErase={canEraseDeletedReports(viewer?.permissions)}
            onErased={() => navigation.push(listHref)}
          />
        ) : (
          <CommunitySupportBanner variant="detail" />
        )}

        <Card className="w-full p-4 lg:p-8 shadow-2xl rounded-2xl lg:rounded-3xl border-0 bg-white dark:bg-gray-900 overflow-hidden">
          <div className="flex w-full min-w-0 flex-col items-start gap-6 lg:gap-8 md:flex-row">
            <div className="w-full min-w-0 flex-1 md:pr-8 sm:border-r-0 md:border-r md:border-gray-200 md:dark:border-gray-700">
              <div className="mb-6 w-full max-w-full overflow-hidden">
                <GameImage
                  game={report.game}
                  prioritizeBanner
                  className="w-full max-w-full aspect-video rounded-lg shadow-md"
                  aspectRatio="video"
                  showFallback
                  preload
                />
              </div>

              <DetailsHeader
                title={report.game.title}
                gameUrl={`/games/${report.game.id}`}
                badges={[
                  <DetailsHeaderBadges
                    key="shared-badges"
                    universalListing={report}
                    showApprovalStatus={isModerator}
                  />,
                ]}
              />

              <section className="mb-6">
                <h2 className="text-lg font-semibold text-gray-700 dark:text-gray-200 mb-3">
                  {props.hardwareTitle}
                </h2>
                <div className="w-full max-w-full rounded-2xl border border-gray-200/70 bg-white/80 p-4 shadow-sm dark:border-gray-700/70 dark:bg-gray-800/80 overflow-hidden">
                  <dl className="space-y-4">
                    {props.hardware.map((field) => (
                      <DetailFieldRow
                        key={field.id}
                        icon={field.icon}
                        label={field.label}
                        value={<span className="block break-words text-pretty">{field.value}</span>}
                      />
                    ))}
                  </dl>
                </div>
              </section>

              <NotesSection content={report.notes ?? ''} />
              <CustomFieldsSection
                title="Emulator-Specific Details"
                fieldValues={report.customFieldValues}
              />
            </div>

            <div className="flex w-full flex-col items-center gap-4 md:w-auto md:min-w-[180px] md:shrink-0 md:items-start">
              <div className="flex items-start justify-between w-full gap-2">
                <AuthorPanel author={report.author} postedAt={report.createdAt} />
                {!report.deletion && (
                  <BookmarkButton reportType={props.reportType} reportId={report.id} />
                )}
              </div>
              {!report.deletion && (
                <ActionButtonsStack>
                  <EditReportButton
                    reportType={props.reportType}
                    reportId={report.id}
                    onSuccess={refresh}
                  />
                  <DeleteReportButton
                    reportType={props.reportType}
                    report={report}
                    viewer={viewer}
                    onDeleted={() => navigation.push(listHref)}
                  />
                  <FlagReportButton
                    reportType={props.reportType}
                    reportId={report.id}
                    authorId={report.authorId}
                    currentUserId={viewer?.id}
                    onSuccess={() => {
                      refresh()
                      refreshMute()
                    }}
                  />
                  <VerifyReportButton
                    reportType={props.reportType}
                    reportId={report.id}
                    emulatorId={report.emulatorId}
                    authorId={report.authorId}
                    isAlreadyVerified={Boolean(viewerVerification)}
                    verificationId={viewerVerification?.id}
                    onSuccess={refresh}
                  />
                  <ReportMuteButton reportType={props.reportType} reportId={report.id} />
                  <ViewConfigButton
                    reportType={props.reportType}
                    reportId={report.id}
                    emulatorId={report.emulatorId}
                  />
                  <CompatibilityReportApprovalActions
                    listing={report}
                    listingType={props.reportType}
                    onApprovalSuccess={refresh}
                  />
                </ActionButtonsStack>
              )}
            </div>
          </div>

          {!report.deletion && (
            <VotingSection id="vote-section">
              <VoteButtons
                reportType={props.reportType}
                currentVote={report.userVote ?? null}
                upVoteCount={report.upVotes}
                totalVotes={report.totalVotes}
                onVote={(value) => voteMutation.mutateAsync({ reportId: report.id, value })}
                isLoading={voteMutation.isPending}
              />
            </VotingSection>
          )}

          {isModerator && (
            <ModeratorInfoPanel listingId={report.id} listingType={props.reportType} />
          )}

          {!report.deletion && (
            <div className="mt-10 border-t border-gray-200 dark:border-gray-700 pt-8">
              <ReportCommentThread
                reportType={props.reportType}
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
          )}
        </Card>
      </motion.div>

      {!report.deletion && (
        <VoteReminderBanner
          listingId={report.id}
          currentVote={report.userVote ?? null}
          onVote={(value) => voteMutation.mutate({ reportId: report.id, value })}
          isLoading={voteMutation.isPending}
        />
      )}
    </div>
  )
}
