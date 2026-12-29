import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { formatCountLabel } from '@/utils/text'
import { ApprovalStatus } from '@orm'
import { type ProfilePartId } from './profile-parts'
import { useNotificationPreferences } from './useNotificationPreferences'

/** Keeps the line of a detail that is still loading. */
const LOADING_DETAIL = '\u00a0'

interface PartState {
  detail?: string
  count?: number
  openCount?: number
}

/** What the menu says about each part of the own profile. */
export function useProfileStates(
  profile: RouterOutput['users']['getProfile'] | undefined,
): Record<ProfilePartId, PartState> {
  const ofUser = { userId: profile?.id ?? '' }
  const enabled = Boolean(profile)
  const reports = api.reportHistory.counts.useQuery().data
  const saved = api.bookmarks.getCounts.useQuery(ofUser, { enabled }).data
  const follows = api.social.getFollowCounts.useQuery(ofUser, { enabled }).data
  const requests = api.social.getFriendRequests.useQuery({ direction: 'received', limit: 1 }).data
  const preferences = api.userPreferences.get.useQuery().data
  const presets = api.pcListings.presets.get.useQuery({}).data
  const { types, isEnabled } = useNotificationPreferences()

  const kinds = reports && [reports.handheld, reports.pc]
  const requestCount = requests?.pagination.total

  function reportsWith(status: ApprovalStatus) {
    return kinds?.reduce((sum, kind) => sum + kind.byStatus[status], 0) ?? 0
  }

  return {
    profile: { detail: profile ? (profile.name ?? undefined) : LOADING_DETAIL },
    reports: {
      count: kinds?.reduce((sum, kind) => sum + kind.total, 0),
      detail: reports
        ? joinDetails([
            `${reportsWith(ApprovalStatus.APPROVED)} approved`,
            counted('rejected', reportsWith(ApprovalStatus.REJECTED)),
            counted('waiting', reportsWith(ApprovalStatus.PENDING)),
          ])
        : LOADING_DETAIL,
    },
    bookmarks: {
      count:
        saved?.visibility === 'visible'
          ? saved.counts.listingBookmarks + saved.counts.pcListingBookmarks
          : undefined,
    },
    connections: {
      openCount: requestCount,
      detail:
        joinDetails([
          follows?.followersCount != null
            ? formatCountLabel('follower', follows.followersCount)
            : undefined,
          requestCount ? formatCountLabel('friend request', requestCount) : undefined,
        ]) ?? (follows && requests ? undefined : LOADING_DETAIL),
    },
    devices: {
      detail:
        joinDetails([
          preferences && formatCountLabel('device', preferences.devicePreferences.length),
          presets && formatCountLabel('PC preset', presets.length),
        ]) ?? LOADING_DETAIL,
    },
    notifications: { detail: types ? (types.some(isEnabled) ? 'On' : 'Off') : LOADING_DETAIL },
    privacy: {
      detail: preferences
        ? preferences.profilePublic
          ? 'Public profile'
          : 'Private profile'
        : LOADING_DETAIL,
    },
    account: { detail: 'Sign-in, sessions, data' },
  }
}

function counted(word: string, count: number) {
  return count > 0 ? `${count} ${word}` : undefined
}

function joinDetails(details: (string | undefined)[]) {
  return details.filter(Boolean).join(', ') || undefined
}
