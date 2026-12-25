import { type RouterOutput } from '@/types/trpc'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'

export type UserProfile = RouterOutput['users']['getUserById']
export type UserReport =
  UserProfile['listings']['items'][number] | UserProfile['pcListings']['items'][number]
export type Viewer = RouterOutput['users']['me']

export function canSeeVotes(user: UserProfile, viewer: Viewer) {
  return (
    user.showVotingActivity ||
    viewer?.id === user.id ||
    roleIncludesRole(viewer?.role, Role.MODERATOR)
  )
}
