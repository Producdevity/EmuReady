'use client'

import { motion } from 'framer-motion'
import { ArrowLeft, Cpu, Gamepad2, Globe2, HardDrive, Hash, Monitor } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import EditListingButton from '@/app/listings/[id]/components/EditListingButton'
import ViewConfigButton from '@/app/listings/[id]/components/ViewConfigButton'
import { CustomFieldsSection } from '@/app/listings/components/shared/CustomFieldsSection'
import { NotesSection } from '@/app/listings/components/shared/NotesSection'
import { VoteButtons } from '@/app/listings/components/shared/voting/VoteButtons'
import { VoteReminderBanner } from '@/app/listings/components/shared/voting/VoteReminderBanner'
import { GameImage } from '@/app/listings/shared/components'
import EditPcListingButton from '@/app/pc-listings/[id]/components/EditPcListingButton'
import CommunitySupportBanner from '@/components/banners/CommunitySupportBanner'
import { CompatibilityReportApprovalActions } from '@/components/compatibility/review'
import { Button, Card } from '@/components/ui'
import GenericVerifyButton from '@/components/verify/GenericVerifyButton'
import { PC_OS_LABELS } from '@/data/pc-os'
import BookmarkButton from '@/features/bookmarks/client/components/BookmarkButton'
import { type BookmarkConfig } from '@/features/bookmarks/client/hooks/useBookmarkToggle'
import { ReportCommentThread } from '@/features/reports/comments/client/ReportCommentThread'
import { DeletedReportBanner } from '@/features/reports/delete/client/DeletedReportBanner'
import { canEraseDeletedReports } from '@/features/reports/delete/shared/report-delete.rules'
import { FlagReportButton } from '@/features/reports/flag/client/components/FlagReportButton'
import { ReportMuteButton } from '@/features/reports/mute/client/ReportMuteButton'
import { useUserBlockActions } from '@/features/user-blocks/client/hooks/useUserBlockActions'
import { trackEvent, type AnalyticsEventParams, type ReportType } from '@/lib/analytics'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { graphicsLabel } from '@/utils/hardware-label'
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

export type HandheldReport = NonNullable<RouterOutput['listings']['byId']>
export type PcReport = NonNullable<RouterOutput['pcListings']['byId']>

interface HardwareField {
  id: string
  icon: ReactNode
  label: string
  value: string
}

interface ReportActions {
  refresh: () => Promise<unknown>
  vote: (value: boolean) => Promise<unknown>
  sendVote: (value: boolean) => void
  isVoting: boolean
}

interface ViewProps {
  reportType: ReportType
  report: HandheldReport | PcReport
  actions: ReportActions
  upVotes: number
  totalVotes: number
  hardwareTitle: string
  hardware: HardwareField[]
  bookmark: BookmarkConfig
  listHref: string
  viewEvent: AnalyticsEventParams<'report_view'>
  editButton: ReactNode
  configButton?: ReactNode
}

export function HandheldReportDetails(props: { report: HandheldReport }) {
  const report = props.report
  const utils = api.useUtils()
  const refresh = () =>
    Promise.all([
      utils.listings.byId.invalidate({ id: report.id }),
      utils.listings.moderatorInfo.invalidate({ id: report.id, type: 'handheld' }),
    ])
  const voteMutation = api.listings.vote.useMutation({
    onSuccess: refresh,
    onError: (error) => reportVoteError(error, report.id),
  })
  const deviceName = `${report.device.brand.name} ${report.device.modelName}`

  return (
    <ReportDetailsView
      reportType="handheld"
      report={report}
      actions={{
        refresh,
        vote: (value) => voteMutation.mutateAsync({ listingId: report.id, value }),
        sendVote: (value) => voteMutation.mutate({ listingId: report.id, value }),
        isVoting: voteMutation.isPending,
      }}
      upVotes={report.upVotes}
      totalVotes={report.totalVotes}
      hardwareTitle="Handheld"
      hardware={[
        {
          id: 'device',
          icon: <Gamepad2 className="h-5 w-5" />,
          label: 'Device',
          value: deviceName,
        },
        ...(report.device.soc
          ? [
              {
                id: 'soc',
                icon: <Cpu className="h-5 w-5" />,
                label: 'SoC',
                value: report.device.soc.name,
              },
            ]
          : []),
      ]}
      bookmark={{ type: 'listing', listingId: report.id }}
      listHref="/listings"
      viewEvent={{
        report_type: 'handheld',
        emulator_name: report.emulator.name,
        system_name: report.game.system.name,
        device_name: deviceName,
        performance_label: report.performance.label,
      }}
      editButton={<EditListingButton listingId={report.id} onSuccess={refresh} />}
      configButton={
        <ViewConfigButton
          reportType="handheld"
          reportId={report.id}
          emulatorId={report.emulatorId}
        />
      }
    />
  )
}

export function PcReportDetails(props: { report: PcReport }) {
  const report = props.report
  const utils = api.useUtils()
  const refresh = () =>
    Promise.all([
      utils.pcListings.byId.invalidate({ id: report.id }),
      utils.listings.moderatorInfo.invalidate({ id: report.id, type: 'pc' }),
    ])
  const voteMutation = api.pcListings.vote.useMutation({
    onSuccess: refresh,
    onError: (error) => reportVoteError(error, report.id),
  })

  return (
    <ReportDetailsView
      reportType="pc"
      report={report}
      actions={{
        refresh,
        vote: (value) => voteMutation.mutateAsync({ pcListingId: report.id, value }),
        sendVote: (value) => voteMutation.mutate({ pcListingId: report.id, value }),
        isVoting: voteMutation.isPending,
      }}
      upVotes={report.upVotes}
      totalVotes={report.totalVotes}
      hardwareTitle="PC Specifications"
      hardware={[
        {
          id: 'cpu',
          icon: <Cpu className="h-5 w-5" />,
          label: 'CPU',
          value: `${report.cpu.brand.name} ${report.cpu.modelName}`,
        },
        {
          id: 'gpu',
          icon: <Monitor className="h-5 w-5" />,
          label: 'GPU',
          value: graphicsLabel(report.gpu),
        },
        {
          id: 'memory',
          icon: <HardDrive className="h-5 w-5" />,
          label: 'Memory',
          value: `${report.memorySize}GB RAM`,
        },
        {
          id: 'os',
          icon: <Globe2 className="h-5 w-5" />,
          label: 'OS',
          value: PC_OS_LABELS[report.os],
        },
        {
          id: 'os-version',
          icon: <Hash className="h-5 w-5" />,
          label: 'OS Version',
          value: report.osVersion.trim() || '—',
        },
      ]}
      bookmark={{ type: 'pcListing', pcListingId: report.id }}
      listHref="/pc-listings"
      viewEvent={{
        report_type: 'pc',
        emulator_name: report.emulator.name,
        system_name: report.game.system.name,
        performance_label: report.performance.label,
      }}
      editButton={<EditPcListingButton pcListingId={report.id} onSuccess={refresh} />}
      configButton={
        <ViewConfigButton reportType="pc" reportId={report.id} emulatorId={report.emulatorId} />
      }
    />
  )
}

function reportVoteError(error: unknown, reportId: string) {
  logger.error('[ReportDetails] vote failed:', error, { reportId })
  toast.error(`Failed to vote: ${getErrorMessage(error)}`)
}

function ReportDetailsView(props: ViewProps) {
  const router = useRouter()
  const utils = api.useUtils()
  const currentUserQuery = api.users.me.useQuery()
  const blockActions = useUserBlockActions()
  const report = props.report
  const viewer = currentUserQuery.data
  const isModerator = roleIncludesRole(viewer?.role, Role.MODERATOR)
  const viewerVerification = report.developerVerifications.find(
    (verification) => verification.developer.id === viewer?.id,
  )
  const refresh = () => {
    props.actions.refresh().catch((error: unknown) => {
      logger.error('[ReportDetails] refresh failed:', error)
    })
  }

  const refreshMute = () => {
    utils.reportMute.get
      .invalidate({ kind: props.reportType, reportId: report.id })
      .catch((error: unknown) => {
        logger.error('[ReportDetails] mute refresh failed:', error)
      })
  }

  const { report_type, emulator_name, system_name, device_name, performance_label } =
    props.viewEvent
  useEffect(() => {
    trackEvent('report_view', {
      report_type,
      emulator_name,
      system_name,
      device_name,
      performance_label,
    })
  }, [report.id, report_type, emulator_name, system_name, device_name, performance_label])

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
            onClick={() => router.back()}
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
            onErased={() => router.push(props.listHref)}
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
                {!report.deletion && <BookmarkButton {...props.bookmark} />}
              </div>
              {!report.deletion && (
                <ActionButtonsStack>
                  {props.editButton}
                  <DeleteReportButton
                    reportType={props.reportType}
                    report={report}
                    viewer={viewer}
                    onDeleted={() => router.push(props.listHref)}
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
                  <GenericVerifyButton
                    type={props.reportType === 'handheld' ? 'listing' : 'pcListing'}
                    listingId={report.id}
                    emulatorId={report.emulatorId}
                    authorId={report.authorId}
                    isAlreadyVerified={Boolean(viewerVerification)}
                    verificationId={viewerVerification?.id}
                    onSuccess={refresh}
                  />
                  <ReportMuteButton reportType={props.reportType} reportId={report.id} />
                  {props.configButton}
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
                upVoteCount={props.upVotes}
                totalVotes={props.totalVotes}
                onVote={props.actions.vote}
                isLoading={props.actions.isVoting}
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
          onVote={props.actions.sendVote}
          isLoading={props.actions.isVoting}
        />
      )}
    </div>
  )
}
