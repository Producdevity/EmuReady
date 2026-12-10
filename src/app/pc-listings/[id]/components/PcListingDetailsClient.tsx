'use client'

import { motion } from 'framer-motion'
import { ArrowLeft, Monitor, Cpu, HardDrive, Globe2, Hash } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { VoteReminderBanner } from '@/app/listings/[id]/components/vote-reminder/VoteReminderBanner'
import { CustomFieldsSection } from '@/app/listings/components/shared/CustomFieldsSection'
import { ActionButtonsStack } from '@/app/listings/components/shared/details/ActionButtonsStack'
import { AuthorPanel } from '@/app/listings/components/shared/details/AuthorPanel'
import { DetailFieldRow } from '@/app/listings/components/shared/details/DetailFieldRow'
import { DetailsHeader } from '@/app/listings/components/shared/details/DetailsHeader'
import { DetailsHeaderBadges } from '@/app/listings/components/shared/details/DetailsHeaderBadges'
import { ModeratorInfoPanel } from '@/app/listings/components/shared/details/ModeratorInfoPanel'
import { logPcVoteError } from '@/app/listings/components/shared/details/utils/logVoteError'
import { refreshPcListingDetail } from '@/app/listings/components/shared/details/utils/refreshListingDetail'
import { VotingSection } from '@/app/listings/components/shared/details/VotingSection'
import { NotesSection } from '@/app/listings/components/shared/NotesSection'
import { GameImage } from '@/app/listings/shared/components'
import CommunitySupportBanner from '@/components/banners/CommunitySupportBanner'
import { CompatibilityReportApprovalActions } from '@/components/compatibility/review'
import { BannedUserBadge, Button, Card } from '@/components/ui'
import { PC_OS_LABELS } from '@/data/pc-os'
import BookmarkButton from '@/features/bookmarks/client/components/BookmarkButton'
import { FlagReportButton } from '@/features/reports/flag/client/components/FlagReportButton'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { roleIncludesRole } from '@/utils/permission-system'
import { type PcOs, Role } from '@orm'
import EditPcListingButton from './EditPcListingButton'
import PcCommentThread from './PcCommentThread'
import PcVoteButtons from './PcVoteButtons'
import VerifyPcListingButton from './VerifyPcListingButton'

export type PcListing = NonNullable<RouterOutput['pcListings']['byId']>

interface Props {
  pcListing: PcListing
}

const osLabels: Record<PcOs | 'UNKNOWN', string> = {
  ...PC_OS_LABELS,
  UNKNOWN: 'Unknown',
}

function PcListingDetailsClient(props: Props) {
  const router = useRouter()
  const utils = api.useUtils()
  const voteSectionRef = useRef<HTMLDivElement>(null)

  // Get current user to check if they can see banned user indicators
  const currentUserQuery = api.users.me.useQuery()
  const canViewBannedUsers = roleIncludesRole(currentUserQuery.data?.role, Role.MODERATOR)

  const pcListingId = props.pcListing.id
  const emulatorName = props.pcListing.emulator.name
  const systemName = props.pcListing.game.system?.name
  const performanceLabel = props.pcListing.performance?.label

  useEffect(() => {
    trackEvent('report_view', {
      report_type: 'pc',
      emulator_name: emulatorName,
      system_name: systemName,
      performance_label: performanceLabel,
    })
  }, [pcListingId, emulatorName, systemName, performanceLabel])

  const osLabel = osLabels[props.pcListing.os as PcOs] ?? osLabels.UNKNOWN
  const osVersion = props.pcListing.osVersion?.trim() ? props.pcListing.osVersion : '—'

  const hardwareFields = [
    {
      id: 'cpu',
      icon: <Cpu className="h-5 w-5" aria-hidden="true" />,
      label: 'CPU',
      value: `${props.pcListing.cpu.brand.name} ${props.pcListing.cpu.modelName}`,
    },
    {
      id: 'gpu',
      icon: <Monitor className="h-5 w-5" aria-hidden="true" />,
      label: 'GPU',
      value: props.pcListing.gpu
        ? `${props.pcListing.gpu.brand.name} ${props.pcListing.gpu.modelName}`
        : 'Integrated Graphics',
    },
    {
      id: 'memory',
      icon: <HardDrive className="h-5 w-5" aria-hidden="true" />,
      label: 'Memory',
      value: `${props.pcListing.memorySize}GB RAM`,
    },
    {
      id: 'os',
      icon: <Globe2 className="h-5 w-5" aria-hidden="true" />,
      label: 'OS',
      value: osLabel,
    },
    {
      id: 'os-version',
      icon: <Hash className="h-5 w-5" aria-hidden="true" />,
      label: 'OS Version',
      value: osVersion,
    },
  ] as const

  const refreshData = () => refreshPcListingDetail({ utils, pcListingId: props.pcListing.id })

  const scrollToVoteSection = () => {
    voteSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const voteMutation = api.pcListings.vote.useMutation({
    onSuccess: refreshData,
    onError: (error) => logPcVoteError({ error, pcListingId: props.pcListing.id }),
  })

  const handleVote = async (value: boolean | null) => {
    if (value !== null) {
      // Normal vote - send the value directly, API handles toggle logic
      await voteMutation.mutateAsync({ pcListingId: props.pcListing.id, value })
    } else if (props.pcListing.userVote !== null) {
      // For vote removal, we need to know what the current vote is and send that same value
      // The API handles toggle logic - if same value is sent, it removes the vote
      await voteMutation.mutateAsync({
        pcListingId: props.pcListing.id,
        value: props.pcListing.userVote, // Send current vote value to toggle it off
      })
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-indigo-50 dark:from-gray-900 dark:to-indigo-950 py-4 lg:py-10 px-4 overflow-x-hidden">
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="mx-auto w-full max-w-5xl"
      >
        {/* Back Navigation */}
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

        <CommunitySupportBanner variant="detail" />

        <Card className="w-full p-4 lg:p-8 shadow-2xl rounded-2xl lg:rounded-3xl border-0 bg-white dark:bg-gray-900 overflow-hidden">
          <div className="flex w-full min-w-0 flex-col items-start gap-6 lg:gap-8 md:flex-row">
            {/* Game Info */}
            <div className="w-full min-w-0 flex-1 md:pr-8 sm:border-r-0 md:border-r md:border-gray-200 md:dark:border-gray-700">
              {/* Game Image */}
              <div className="mb-6 w-full max-w-full overflow-hidden">
                <GameImage
                  prioritizeBanner={true}
                  game={props.pcListing.game}
                  className="w-full max-w-full aspect-video rounded-lg shadow-md"
                  aspectRatio="video"
                  showFallback={true}
                  preload={true}
                />
              </div>

              <DetailsHeader
                title={props.pcListing.game.title}
                gameUrl={`/games/${props.pcListing.game.id}`}
                badges={[
                  <DetailsHeaderBadges
                    key="shared-badges"
                    universalListing={props.pcListing}
                    canViewBannedUsers={canViewBannedUsers}
                  />,
                ]}
              />

              {/* PC Hardware Specifications */}
              <div className="mb-6">
                <h2 className="text-lg font-semibold text-gray-700 dark:text-gray-200 mb-3">
                  PC Specifications
                </h2>
                <div className="w-full max-w-full rounded-2xl border border-gray-200/70 bg-white/80 p-4 shadow-sm dark:border-gray-700/70 dark:bg-gray-800/80 overflow-hidden">
                  <dl className="space-y-4">
                    {hardwareFields.map((field) => (
                      <DetailFieldRow
                        key={field.id}
                        icon={field.icon}
                        label={field.label}
                        value={<span className="block break-words text-pretty">{field.value}</span>}
                      />
                    ))}
                  </dl>
                </div>
              </div>

              <NotesSection content={props.pcListing?.notes ?? ''} />

              <CustomFieldsSection
                title="Emulator-Specific Details"
                fieldValues={props.pcListing?.customFieldValues ?? []}
              />
            </div>

            <div className="flex w-full flex-col items-center gap-4 md:w-auto md:min-w-[180px] md:shrink-0 md:items-start">
              <div className="flex items-start justify-between w-full gap-2">
                <AuthorPanel
                  profileImage={props.pcListing.author?.profileImage}
                  authorName={props.pcListing.author?.name}
                  authorId={props.pcListing.author?.id}
                  postedAt={props.pcListing.createdAt}
                  bannedBadge={
                    <BannedUserBadge
                      author={props.pcListing?.author}
                      canView={canViewBannedUsers}
                      className="mt-1"
                    />
                  }
                />
                <BookmarkButton type="pcListing" pcListingId={props.pcListing.id} />
              </div>

              <ActionButtonsStack>
                <EditPcListingButton pcListingId={props.pcListing.id} onSuccess={refreshData} />
                <FlagReportButton
                  reportType="pc"
                  reportId={props.pcListing.id}
                  authorId={props.pcListing.authorId}
                  currentUserId={currentUserQuery.data?.id}
                  onSuccess={refreshData}
                />
                <VerifyPcListingButton
                  pcListingId={props.pcListing.id}
                  emulatorId={props.pcListing.emulatorId}
                  authorId={props.pcListing.authorId}
                  isAlreadyVerified={
                    props.pcListing.developerVerifications?.some(
                      (v: NonNullable<typeof props.pcListing.developerVerifications>[0]) =>
                        v.developer.id === currentUserQuery.data?.id,
                    ) ?? false
                  }
                  verificationId={
                    props.pcListing.developerVerifications?.find(
                      (v: NonNullable<typeof props.pcListing.developerVerifications>[0]) =>
                        v.developer.id === currentUserQuery.data?.id,
                    )?.id
                  }
                  onSuccess={refreshData}
                />
                <CompatibilityReportApprovalActions
                  listing={props.pcListing}
                  listingType="pc"
                  onApprovalSuccess={refreshData}
                />
              </ActionButtonsStack>
            </div>
          </div>

          {/* Voting Section */}
          <VotingSection id="vote-section" ref={voteSectionRef}>
            <PcVoteButtons
              pcListingId={props.pcListing.id}
              currentVote={props.pcListing.userVote ?? null}
              upVoteCount={props.pcListing.upvotes ?? 0}
              totalVotes={(props.pcListing.upvotes ?? 0) + (props.pcListing.downvotes ?? 0)}
              onVoteSuccess={refreshData}
            />
          </VotingSection>

          {canViewBannedUsers && (
            <ModeratorInfoPanel listingId={props.pcListing.id} listingType="pc" />
          )}

          {/* Comments Section */}
          <div className="mt-8 pt-8 border-t border-gray-200 dark:border-gray-700">
            <PcCommentThread
              pcListingId={props.pcListing.id}
              pcListingOwnerId={props.pcListing.authorId ?? undefined}
              emulatorId={props.pcListing.emulator.id}
            />
          </div>
        </Card>
      </motion.div>

      {/* Vote Reminder Banner */}
      <VoteReminderBanner
        listingId={props.pcListing.id}
        onVoteClick={scrollToVoteSection}
        currentVote={props.pcListing.userVote ?? null}
        onVote={handleVote}
      />
    </div>
  )
}

export default PcListingDetailsClient
