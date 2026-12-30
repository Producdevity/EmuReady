import * as z from 'zod'

export const UpdateUserPreferencesSchema = z.object({
  defaultToUserDevices: z.boolean().optional(),
  defaultToUserSocs: z.boolean().optional(),
  showNsfw: z.boolean().optional(),
  bio: z.string().max(500).optional(),
  profilePublic: z.boolean().optional(),
  showActivityInFeed: z.boolean().optional(),
  showVotingActivity: z.boolean().optional(),
  allowFollows: z.boolean().optional(),
  allowFriendRequests: z.boolean().optional(),
  followersVisible: z.boolean().optional(),
  followingVisible: z.boolean().optional(),
  bookmarksVisible: z.boolean().optional(),
  followedGamesVisible: z.boolean().optional(),
})

export const BulkUpdateDevicePreferencesSchema = z.object({
  deviceIds: z.array(z.uuid()),
})

export const AddDevicePreferencesSchema = BulkUpdateDevicePreferencesSchema.extend({
  startsWithDevices: z.boolean(),
})
export type AddDevicePreferences = z.output<typeof AddDevicePreferencesSchema>

export const BulkUpdateSocPreferencesSchema = z.object({
  socIds: z.array(z.uuid()),
})
