import { UpdateUserPreferencesSchema } from '@/schemas/userPreferences'

export const PRIVACY_FIELDS = {
  profilePublic: true,
  showActivityInFeed: true,
  showVotingActivity: true,
  bookmarksVisible: true,
  allowFollows: true,
  allowFriendRequests: true,
  followersVisible: true,
  followingVisible: true,
  followedGamesVisible: true,
} satisfies Record<string, true>

const privacy = UpdateUserPreferencesSchema.pick(PRIVACY_FIELDS)
export const UpdatePrivacySchema = privacy.strict()
export const PrivacySettingsSchema = privacy.required()
