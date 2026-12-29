import {
  User,
  Users,
  ShieldUser,
  Calendar,
  ThumbsUp,
  GamepadIcon,
  Monitor,
  Copy,
  ExternalLink,
  TrendingUp,
  Award,
  Settings,
  Plus,
  Minus,
  Flag,
  Gavel,
  Bookmark,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { isIncludedIn } from 'remeda'
import {
  Modal,
  Code,
  Button,
  Badge,
  LoadingSpinner,
  Input,
  LocalizedDate,
  UnderlineTabBar,
  UserBadgeItem,
} from '@/components/ui'
import { UI_CONSTANTS } from '@/data/constants'
import useDebouncedValue from '@/hooks/useDebouncedValue'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { TRUST_LEVELS } from '@/lib/trust/config'
import { cn } from '@/lib/utils'
import { getRoleVariant } from '@/utils/badge-colors'
import { copyToClipboard } from '@/utils/copyToClipboard'
import getErrorMessage from '@/utils/getErrorMessage'
import { canBanUser, hasPermission, PERMISSIONS, roleIncludesRole } from '@/utils/permission-system'
import { type ReportStatus, Role } from '@orm'
import UserActivityBookmarksFollowsTab from './UserActivityBookmarksFollowsTab'
import UserActivityListingsTab from './UserActivityListingsTab'
import UserActivityReportsTab from './UserActivityReportsTab'
import UserActivitySocialTab from './UserActivitySocialTab'
import UserActivityTrustActionsTab from './UserActivityTrustActionsTab'
import UserActivityVotesTab from './UserActivityVotesTab'
import UserBanStatus from './UserBanStatus'
import UserEntitlementsPanel from './UserEntitlementsPanel'

const ACTIVITY_TABS = [
  'listings',
  'pcListings',
  'votes',
  'trustActions',
  'reports',
  'social',
  'bookmarksFollows',
] as const
type ActivityTab = (typeof ACTIVITY_TABS)[number]

const ITEMS_PER_PAGE = 10

interface Props {
  userId: string | null
  isOpen: boolean
  onClose: () => void
  initialTab?: string | null
}

function useReportFilters() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [emulator, setEmulator] = useState('')
  const debouncedSearch = useDebouncedValue(search, UI_CONSTANTS.DEBOUNCE_DELAY)
  return {
    page,
    search,
    emulator,
    debouncedSearch,
    setPage,
    changeSearch: (value: string) => {
      setSearch(value)
      setPage(1)
    },
    changeEmulator: (value: string) => {
      setEmulator(value)
      setPage(1)
    },
  }
}

function UserDetailsModal(props: Props) {
  const utils = api.useUtils()
  const router = useRouter()

  const [activeTab, setActiveTab] = useState<ActivityTab>(
    isIncludedIn(props.initialTab, ACTIVITY_TABS) ? props.initialTab : 'listings',
  )

  const handheld = useReportFilters()
  const pc = useReportFilters()
  const filters = activeTab === 'pcListings' ? pc : handheld
  const [listingsDevice, setListingsDevice] = useState('')

  const [votesPage, setVotesPage] = useState(1)
  const [votesSearch, setVotesSearch] = useState('')

  const [trustActionsPage, setTrustActionsPage] = useState(1)

  const [reportsPage, setReportsPage] = useState(1)
  const [reportsStatus, setReportsStatus] = useState<ReportStatus | undefined>()

  const debouncedVotesSearch = useDebouncedValue(votesSearch, UI_CONSTANTS.DEBOUNCE_DELAY)

  const userQuery = api.users.getUserById.useQuery(
    {
      userId: props.userId ?? '',
      listingsPage: handheld.page,
      listingsLimit: ITEMS_PER_PAGE,
      listingsSearch: handheld.debouncedSearch || undefined,
      listingsDevice: listingsDevice || undefined,
      listingsEmulator: handheld.emulator || undefined,
      pcListingsPage: pc.page,
      pcListingsLimit: ITEMS_PER_PAGE,
      pcListingsSearch: pc.debouncedSearch || undefined,
      pcListingsEmulator: pc.emulator || undefined,
      votesPage,
      votesLimit: ITEMS_PER_PAGE,
      votesSearch: debouncedVotesSearch || undefined,
      trustActionsPage,
      trustActionsLimit: ITEMS_PER_PAGE,
    },
    {
      enabled: !!props.userId,
      placeholderData: (previous) => previous,
    },
  )

  const currentUserQuery = api.users.me.useQuery()
  const isSuperAdmin = roleIncludesRole(currentUserQuery.data?.role, Role.SUPER_ADMIN)
  const isModerator = roleIncludesRole(currentUserQuery.data?.role, Role.MODERATOR)
  const canBanTarget =
    isModerator &&
    userQuery.data?.role != null &&
    canBanUser(currentUserQuery.data?.role ?? null, userQuery.data.role)

  const canViewBans = hasPermission(currentUserQuery.data?.permissions, PERMISSIONS.VIEW_USER_BANS)
  const banStatusQuery = api.userBans.checkUserBanStatus.useQuery(
    { userId: props.userId ?? '' },
    { enabled: !!props.userId && canViewBans },
  )

  const reportStatsQuery = api.listingReports.getUserReportStats.useQuery(
    { userId: props.userId ?? '' },
    { enabled: !!props.userId },
  )

  const reportsQuery = api.listingReports.getUserReports.useQuery(
    { userId: props.userId ?? '', page: reportsPage, limit: ITEMS_PER_PAGE, status: reportsStatus },
    { enabled: !!props.userId && activeTab === 'reports' },
  )

  const socialOverviewQuery = api.users.getSocialOverview.useQuery(
    { userId: props.userId ?? '' },
    { enabled: !!props.userId && activeTab === 'social' },
  )

  const bookmarkCountsQuery = api.bookmarks.getCounts.useQuery(
    { userId: props.userId ?? '' },
    { enabled: !!props.userId },
  )
  const gameFollowCountQuery = api.gameFollows.getGameFollowCount.useQuery(
    { userId: props.userId ?? '' },
    { enabled: !!props.userId },
  )

  const [customAdjustment, setCustomAdjustment] = useState('')
  const [adjustmentReason, setAdjustmentReason] = useState('')

  const adjustTrustScoreMutation = api.trust.adjustTrustScore.useMutation({
    onSuccess: () => {
      toast.success('Trust score adjusted successfully')
      setCustomAdjustment('')
      setAdjustmentReason('')
      if (!props.userId) return
      utils.users.getUserById.invalidate({ userId: props.userId }).catch(console.error)
    },
    onError: (error) => {
      toast.error(`Failed to adjust trust score: ${getErrorMessage(error)}`)
    },
  })
  const isAdjusting = adjustTrustScoreMutation.isPending

  const handleTrustScoreAdjustment = (adjustment: number) => {
    if (!props.userId || !adjustmentReason.trim()) {
      return toast.error('Please provide a reason for the adjustment')
    }

    if (Math.abs(adjustment) > 1000) {
      return toast.error('Adjustment value must be between -1000 and 1000')
    }

    adjustTrustScoreMutation.mutate({
      userId: props.userId,
      adjustment,
      reason: adjustmentReason.trim(),
    })
  }

  function handleListingsDeviceChange(value: string) {
    setListingsDevice(value)
    handheld.setPage(1)
  }

  function handleVotesSearchChange(value: string) {
    setVotesSearch(value)
    setVotesPage(1)
  }

  function handleReportsStatusChange(status: ReportStatus | undefined) {
    setReportsStatus(status)
    setReportsPage(1)
  }

  if (!props.isOpen) return null

  const { followers = null, following = null } = userQuery.data?._count ?? {}
  const socialCount = followers === null || following === null ? undefined : followers + following
  const reportTabs = [
    {
      id: 'listings',
      label: 'Handheld Reports',
      icon: GamepadIcon,
      count: userQuery.data?._count.listings ?? 0,
    },
    {
      id: 'pcListings',
      label: 'PC Reports',
      icon: Monitor,
      count: userQuery.data?._count.pcListings ?? 0,
    },
  ] as const

  const TABS: { id: ActivityTab; label: string; icon: typeof GamepadIcon; count?: number }[] = [
    ...reportTabs,
    {
      id: 'votes',
      label: 'Votes',
      icon: ThumbsUp,
      count: userQuery.data?._count?.votes ?? 0,
    },
    {
      id: 'trustActions',
      label: 'Trust Actions',
      icon: TrendingUp,
      count: userQuery.data?.trustActionLogs?.pagination?.total ?? 0,
    },
    {
      id: 'reports',
      label: 'Flags',
      icon: Flag,
      count: reportStatsQuery.data?.totalReports ?? 0,
    },
    {
      id: 'social',
      label: 'Social',
      icon: Users,
      count: socialCount,
    },
    {
      id: 'bookmarksFollows',
      label: 'Bookmarks',
      icon: Bookmark,
      count:
        (bookmarkCountsQuery.data?.visibility === 'visible'
          ? bookmarkCountsQuery.data.counts.listingBookmarks +
            bookmarkCountsQuery.data.counts.pcListingBookmarks
          : 0) +
        (gameFollowCountQuery.data?.visibility === 'visible'
          ? gameFollowCountQuery.data.counts.followedGames
          : 0),
    },
  ]

  return (
    <Modal
      isOpen={props.isOpen}
      onClose={props.onClose}
      title={`User Details: ${userQuery.data?.name ?? 'Loading...'}`}
      size="4xl"
      isBusy={isAdjusting}
    >
      {userQuery.isPending && (
        <div className="flex items-center justify-center py-12">
          <LoadingSpinner />
        </div>
      )}

      {userQuery.error && (
        <div className="text-center py-12">
          <p className="text-red-600 dark:text-red-400">
            Failed to load user details: {userQuery.error.message}
          </p>
        </div>
      )}

      {userQuery.data && (
        <div className="relative">
          <div className="relative h-32 bg-gradient-to-br from-purple-500 via-blue-600 to-indigo-500 rounded-t-lg overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

            <div className="absolute bottom-4 left-6 right-6 flex items-end gap-4">
              <div className="relative">
                {userQuery.data.profileImage ? (
                  <Image
                    src={userQuery.data.profileImage}
                    alt={userQuery.data.name ?? 'User'}
                    width={64}
                    height={64}
                    className="w-16 h-16 rounded-full border-4 border-white/20 object-cover"
                    unoptimized
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full border-4 border-white/20 bg-white/10 flex items-center justify-center">
                    <User className="w-8 h-8 text-white" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <h1 className="text-xl font-bold text-white mb-1 drop-shadow-lg">
                  {userQuery.data.name ?? 'Unknown User'}
                </h1>
                <div className="flex items-center gap-3">
                  <Badge
                    variant={getRoleVariant(userQuery.data.role ?? 'USER')}
                    className="text-xs"
                  >
                    {userQuery.data.role}
                  </Badge>
                  <span className="text-white/80 text-sm">
                    Member since <LocalizedDate date={userQuery.data.createdAt} format="date" />
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
              {reportTabs.map(({ id, icon: Icon, label, count }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg text-left hover:ring-2 hover:ring-blue-300 dark:hover:ring-blue-700 transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Icon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    <span className="text-sm font-medium text-blue-800 dark:text-blue-300">
                      {label}
                    </span>
                  </div>
                  <p className="text-2xl font-bold text-blue-900 dark:text-blue-100">{count}</p>
                </button>
              ))}

              <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <ThumbsUp className="w-5 h-5 text-green-600 dark:text-green-400" />
                  <span className="text-sm font-medium text-green-800 dark:text-green-300">
                    Votes Cast
                  </span>
                </div>
                <p className="text-2xl font-bold text-green-900 dark:text-green-100">
                  {userQuery.data._count?.votes ?? 0}
                </p>
              </div>

              <div className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <TrendingUp className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                  <span className="text-sm font-medium text-orange-800 dark:text-orange-300">
                    Trust Score
                  </span>
                </div>
                <p
                  className="text-2xl font-bold text-orange-900 dark:text-orange-100"
                  aria-label="Trust score value"
                >
                  {userQuery.data.trustScore}
                </p>
                <p className="text-xs text-orange-700 dark:text-orange-300">
                  {TRUST_LEVELS.find(
                    (level) =>
                      userQuery.data?.trustScore && userQuery.data.trustScore >= level.minScore,
                  )?.name || 'Unranked'}
                </p>
              </div>

              <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Calendar className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                  <span className="text-sm font-medium text-purple-800 dark:text-purple-300">
                    Account Age
                  </span>
                </div>
                <p className="text-lg font-bold text-purple-900 dark:text-purple-100">
                  <LocalizedDate date={userQuery.data.createdAt} format="timeAgo" />
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('reports')}
                className="bg-red-50 dark:bg-red-900/20 p-4 rounded-lg text-left hover:ring-2 hover:ring-red-300 dark:hover:ring-red-700 transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2 mb-2">
                  <Flag className="w-5 h-5 text-red-600 dark:text-red-400" />
                  <span className="text-sm font-medium text-red-800 dark:text-red-300">Flags</span>
                </div>
                <p className="text-2xl font-bold text-red-900 dark:text-red-100">
                  {reportStatsQuery.data?.totalReports ?? 0}
                </p>
                <p className="text-xs text-red-700 dark:text-red-300">
                  {reportStatsQuery.data?.reportedListingsCount ?? 0} reports flagged
                </p>
              </button>
            </div>

            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <User className="w-5 h-5" />
                User Information
              </h3>

              <div className="grid md:grid-cols-2 gap-3">
                <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      User ID
                    </span>
                    <div className="flex items-center gap-2">
                      <Code
                        label={`${userQuery.data.id?.slice(0, 10) ?? 'N/A'}...`}
                        value={userQuery.data.id}
                      />
                      <button
                        type="button"
                        onClick={() => copyToClipboard(userQuery.data?.id ?? null)}
                        className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors duration-200"
                        title="Copy User ID"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      Role
                    </span>
                    <div className="flex items-center gap-2">
                      <ShieldUser className="w-4 h-4 text-gray-500" />
                      <Badge variant={getRoleVariant(userQuery.data.role ?? 'USER')}>
                        {userQuery.data.role}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300 block mb-1">
                    Member Since
                  </span>
                  <p className="text-sm text-gray-900 dark:text-white">
                    <LocalizedDate date={userQuery.data.createdAt} format="date" />
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    <LocalizedDate date={userQuery.data.createdAt} format="timeAgo" />
                  </p>
                </div>

                {canViewBans && (
                  <UserBanStatus status={banStatusQuery.data} isError={banStatusQuery.isError} />
                )}
              </div>
            </div>

            <div className="space-y-4">
              <UnderlineTabBar
                tabs={TABS}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                size="md"
              />

              <div className="min-h-[200px]">
                {(activeTab === 'listings' || activeTab === 'pcListings') && (
                  <UserActivityListingsTab
                    listings={userQuery.data[activeTab]}
                    totalCount={userQuery.data._count[activeTab]}
                    emulators={
                      activeTab === 'pcListings'
                        ? userQuery.data.filterOptions.pcEmulators
                        : userQuery.data.filterOptions.emulators
                    }
                    onPageChange={filters.setPage}
                    search={filters.search}
                    onSearchChange={filters.changeSearch}
                    deviceFilter={
                      activeTab === 'listings'
                        ? {
                            devices: userQuery.data.filterOptions.devices,
                            value: listingsDevice,
                            onChange: handleListingsDeviceChange,
                          }
                        : undefined
                    }
                    emulator={filters.emulator}
                    onEmulatorChange={filters.changeEmulator}
                    isFetching={userQuery.isFetching}
                  />
                )}
                {activeTab === 'votes' && (
                  <UserActivityVotesTab
                    votes={userQuery.data.votes}
                    totalCount={userQuery.data._count?.votes ?? 0}
                    userId={props.userId ?? ''}
                    page={votesPage}
                    onPageChange={setVotesPage}
                    search={votesSearch}
                    onSearchChange={handleVotesSearchChange}
                    isFetching={userQuery.isFetching}
                    isModerator={isModerator}
                  />
                )}
                {activeTab === 'trustActions' && (
                  <UserActivityTrustActionsTab
                    trustActionLogs={userQuery.data.trustActionLogs}
                    page={trustActionsPage}
                    onPageChange={setTrustActionsPage}
                    isFetching={userQuery.isFetching}
                  />
                )}
                {activeTab === 'reports' && reportsQuery.data && (
                  <UserActivityReportsTab
                    reports={reportsQuery.data}
                    page={reportsPage}
                    onPageChange={setReportsPage}
                    status={reportsStatus}
                    onStatusChange={handleReportsStatusChange}
                    isFetching={reportsQuery.isFetching}
                  />
                )}
                {activeTab === 'reports' && reportsQuery.isPending && (
                  <div className="flex items-center justify-center py-8">
                    <LoadingSpinner />
                  </div>
                )}
                {activeTab === 'social' && socialOverviewQuery.data && props.userId && (
                  <UserActivitySocialTab
                    data={socialOverviewQuery.data}
                    userId={props.userId}
                    isFetching={socialOverviewQuery.isFetching}
                  />
                )}
                {activeTab === 'social' && socialOverviewQuery.isPending && (
                  <div className="flex items-center justify-center py-8">
                    <LoadingSpinner />
                  </div>
                )}
                {activeTab === 'bookmarksFollows' && props.userId && (
                  <UserActivityBookmarksFollowsTab userId={props.userId} />
                )}
              </div>
            </div>

            {isSuperAdmin && (
              <div className="p-4 bg-gradient-to-br from-purple-50/50 to-blue-50/50 dark:from-purple-900/10 dark:to-blue-900/10 rounded-lg border border-purple-200/30 dark:border-purple-800/30">
                <div className="flex items-center gap-2 mb-3">
                  <Settings className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  <span className="text-sm font-medium text-purple-900 dark:text-purple-100">
                    Trust Score Adjustment
                  </span>
                  <Badge variant="default" size="sm" className="text-xs">
                    {userQuery.data.role}
                  </Badge>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-600 dark:text-gray-400 font-medium min-w-0 flex-shrink-0">
                      Quick:
                    </span>
                    <div className="flex gap-1">
                      {[-10, -1, 1, 10].map((value) => (
                        <Button
                          key={value}
                          variant="outline"
                          size="sm"
                          onClick={() => handleTrustScoreAdjustment(value)}
                          disabled={isAdjusting || !adjustmentReason.trim()}
                          className={cn(
                            'h-8 px-2 text-xs min-w-[44px] transition-all duration-200',
                            value > 0
                              ? 'border-green-200 text-green-700 hover:bg-green-50 hover:border-green-300 dark:border-green-800 dark:text-green-400 dark:hover:bg-green-900/20'
                              : 'border-red-200 text-red-700 hover:bg-red-50 hover:border-red-300 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-900/20',
                          )}
                        >
                          {value > 0 ? (
                            <Plus className="w-3 h-3 mr-1" />
                          ) : (
                            <Minus className="w-3 h-3 mr-1" />
                          )}
                          <span>{Math.abs(value)}</span>
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-600 dark:text-gray-400 font-medium min-w-0 flex-shrink-0">
                      Custom:
                    </span>
                    <Input
                      type="number"
                      placeholder="±points"
                      aria-label="Custom trust adjustment value"
                      value={customAdjustment}
                      onChange={(e) => setCustomAdjustment(e.target.value)}
                      disabled={isAdjusting}
                      size="sm"
                      className="w-24"
                      min="-1000"
                      max="1000"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const adjustment = parseInt(customAdjustment)
                        if (!isNaN(adjustment) && adjustment !== 0) {
                          handleTrustScoreAdjustment(adjustment)
                        } else {
                          toast.error('Please enter a valid non-zero number')
                        }
                      }}
                      disabled={isAdjusting || !customAdjustment.trim() || !adjustmentReason.trim()}
                      className="h-8 px-3 text-xs"
                    >
                      Apply
                    </Button>
                  </div>

                  <div>
                    <Input
                      placeholder="Reason for adjustment (required)"
                      aria-label="Reason for trust adjustment"
                      value={adjustmentReason}
                      onChange={(e) => setAdjustmentReason(e.target.value)}
                      disabled={isAdjusting}
                      size="sm"
                      maxLength={500}
                    />
                  </div>

                  {isAdjusting && (
                    <div className="flex items-center gap-2 text-xs text-purple-600 dark:text-purple-400">
                      <LoadingSpinner />
                      <span>Applying adjustment...</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {props.userId && <UserEntitlementsPanel userId={props.userId} />}

            {userQuery.data.userBadges && userQuery.data.userBadges.length > 0 && (
              <div className="p-4 bg-gradient-to-br from-purple-50/50 to-blue-50/50 dark:from-purple-900/10 dark:to-blue-900/10 rounded-lg border border-purple-200/30 dark:border-purple-800/30">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                    <Award className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    Badges Earned
                  </span>
                  <span className="text-xs bg-purple-100 dark:bg-purple-900/50 text-purple-800 dark:text-purple-300 px-2 py-1 rounded-full">
                    {userQuery.data.userBadges.length} total
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {userQuery.data.userBadges.map((userBadge) => (
                    <UserBadgeItem
                      key={userBadge.id}
                      name={userBadge.badge.name}
                      color={userBadge.color || userBadge.badge.color}
                      icon={userBadge.badge.icon}
                      description={userBadge.badge.description}
                      size="md"
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-4 border-t border-gray-200 dark:border-gray-700">
              <Button size="sm" variant="ghost" asChild icon={ExternalLink}>
                <Link href={`/users/${userQuery.data.id}`}>View Profile</Link>
              </Button>
              {canBanTarget && banStatusQuery.data?.isBanned === false && (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    router.push(`/admin/user-bans?action=ban&userId=${props.userId}`)
                  }}
                  icon={Gavel}
                >
                  Ban User
                </Button>
              )}
              {!canBanTarget && roleIncludesRole(currentUserQuery.data?.role, Role.MODERATOR) && (
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  Cannot ban {userQuery.data.role} role or higher
                </span>
              )}
              <div className="ml-auto">
                <Button size="sm" variant="outline" onClick={props.onClose} disabled={isAdjusting}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}

export default UserDetailsModal
