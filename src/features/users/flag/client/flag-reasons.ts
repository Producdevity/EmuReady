import { UserFlagReason } from '@orm'

export const USER_FLAG_REASONS = {
  [UserFlagReason.SPAM]: 'Spam',
  [UserFlagReason.INAPPROPRIATE_PROFILE]: 'Inappropriate profile',
  [UserFlagReason.HARASSMENT]: 'Harassment',
  [UserFlagReason.IMPERSONATION]: 'Impersonation',
  [UserFlagReason.OTHER]: 'Other',
} satisfies Record<UserFlagReason, string>

export const USER_FLAG_OPTIONS = Object.values(UserFlagReason).map((value) => ({
  value,
  label: USER_FLAG_REASONS[value],
}))
