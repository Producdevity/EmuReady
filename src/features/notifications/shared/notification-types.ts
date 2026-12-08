import { NotificationCategory, NotificationType } from '@orm'

export const NOTIFICATION_CATEGORY_BY_TYPE: Record<NotificationType, NotificationCategory> = {
  [NotificationType.LISTING_COMMENT]: NotificationCategory.ENGAGEMENT,
  [NotificationType.LISTING_VOTE_UP]: NotificationCategory.ENGAGEMENT,
  [NotificationType.LISTING_VOTE_DOWN]: NotificationCategory.ENGAGEMENT,
  [NotificationType.COMMENT_REPLY]: NotificationCategory.ENGAGEMENT,
  [NotificationType.USER_MENTION]: NotificationCategory.ENGAGEMENT,
  [NotificationType.COMMENT_ON_LISTING]: NotificationCategory.ENGAGEMENT,
  [NotificationType.REPLY_TO_COMMENT]: NotificationCategory.ENGAGEMENT,
  [NotificationType.LISTING_UPVOTED]: NotificationCategory.ENGAGEMENT,
  [NotificationType.LISTING_DOWNVOTED]: NotificationCategory.ENGAGEMENT,
  [NotificationType.COMMENT_UPVOTED]: NotificationCategory.ENGAGEMENT,
  [NotificationType.COMMENT_DOWNVOTED]: NotificationCategory.ENGAGEMENT,
  [NotificationType.NEW_DEVICE_LISTING]: NotificationCategory.CONTENT,
  [NotificationType.NEW_SOC_LISTING]: NotificationCategory.CONTENT,
  [NotificationType.GAME_ADDED]: NotificationCategory.CONTENT,
  [NotificationType.EMULATOR_UPDATED]: NotificationCategory.CONTENT,
  [NotificationType.FOLLOWED_GAME_NEW_LISTING]: NotificationCategory.CONTENT,
  [NotificationType.FOLLOWED_GAME_NEW_PC_LISTING]: NotificationCategory.CONTENT,
  [NotificationType.GAME_SUBMISSION_REVIEWED]: NotificationCategory.CONTENT,
  [NotificationType.MAINTENANCE_NOTICE]: NotificationCategory.SYSTEM,
  [NotificationType.FEATURE_ANNOUNCEMENT]: NotificationCategory.SYSTEM,
  [NotificationType.POLICY_UPDATE]: NotificationCategory.SYSTEM,
  [NotificationType.WEEKLY_DIGEST]: NotificationCategory.SYSTEM,
  [NotificationType.MONTHLY_ACTIVE_BONUS]: NotificationCategory.SYSTEM,
  [NotificationType.LISTING_APPROVED]: NotificationCategory.MODERATION,
  [NotificationType.LISTING_REJECTED]: NotificationCategory.MODERATION,
  [NotificationType.LISTING_DEVELOPER_VERIFIED]: NotificationCategory.MODERATION,
  [NotificationType.CONTENT_FLAGGED]: NotificationCategory.MODERATION,
  [NotificationType.ACCOUNT_WARNING]: NotificationCategory.MODERATION,
  [NotificationType.ROLE_CHANGED]: NotificationCategory.MODERATION,
  [NotificationType.USER_BANNED]: NotificationCategory.MODERATION,
  [NotificationType.USER_UNBANNED]: NotificationCategory.MODERATION,
  [NotificationType.REPORT_CREATED]: NotificationCategory.MODERATION,
  [NotificationType.REPORT_STATUS_CHANGED]: NotificationCategory.MODERATION,
  [NotificationType.VERIFIED_DEVELOPER]: NotificationCategory.MODERATION,
  [NotificationType.NEW_FOLLOWER]: NotificationCategory.SOCIAL,
  [NotificationType.FRIEND_REQUEST_RECEIVED]: NotificationCategory.SOCIAL,
  [NotificationType.FRIEND_REQUEST_ACCEPTED]: NotificationCategory.SOCIAL,
  [NotificationType.FOLLOWED_USER_NEW_LISTING]: NotificationCategory.SOCIAL,
  [NotificationType.FOLLOWED_USER_NEW_PC_LISTING]: NotificationCategory.SOCIAL,
}

// Legacy rows and preferences may still hold these alias types; new rows never do.
const CANONICAL_TYPE_BY_ALIAS: Partial<Record<NotificationType, NotificationType>> = {
  [NotificationType.COMMENT_ON_LISTING]: NotificationType.LISTING_COMMENT,
  [NotificationType.REPLY_TO_COMMENT]: NotificationType.COMMENT_REPLY,
  [NotificationType.LISTING_UPVOTED]: NotificationType.LISTING_VOTE_UP,
  [NotificationType.LISTING_DOWNVOTED]: NotificationType.LISTING_VOTE_DOWN,
}

export function canonicalNotificationType(type: NotificationType): NotificationType {
  return CANONICAL_TYPE_BY_ALIAS[type] ?? type
}

export interface NotificationPreferenceItem {
  type: NotificationType
  label: string
  description: string
}

// Types that stay off until the user turns them on. Every other type is on by default.
const OFF_BY_DEFAULT_TYPES: ReadonlySet<NotificationType> = new Set()

export function isInAppEnabledByDefault(type: NotificationType): boolean {
  return !OFF_BY_DEFAULT_TYPES.has(type)
}

// The types offered as preferences, in display order. Shown as-is on the web settings page and in
// the mobile app.
export const NOTIFICATION_PREFERENCE_ITEMS: readonly NotificationPreferenceItem[] = [
  {
    type: NotificationType.LISTING_COMMENT,
    label: 'Report Comments',
    description: 'When someone comments on one of your reports',
  },
  {
    type: NotificationType.COMMENT_REPLY,
    label: 'Comment Replies',
    description: 'When someone replies to one of your comments',
  },
  {
    type: NotificationType.LISTING_VOTE_UP,
    label: 'Report Upvotes',
    description: 'When someone upvotes one of your reports',
  },
  {
    type: NotificationType.LISTING_VOTE_DOWN,
    label: 'Report Downvotes',
    description: 'When someone downvotes one of your reports',
  },
  {
    type: NotificationType.COMMENT_UPVOTED,
    label: 'Comment Upvotes',
    description: 'When someone upvotes one of your comments',
  },
  {
    type: NotificationType.COMMENT_DOWNVOTED,
    label: 'Comment Downvotes',
    description: 'When someone downvotes one of your comments',
  },
  {
    type: NotificationType.USER_MENTION,
    label: 'Mentions',
    description: 'When someone mentions you',
  },
  {
    type: NotificationType.FOLLOWED_GAME_NEW_LISTING,
    label: 'New Handheld Reports for Followed Games',
    description: 'When Handheld Reports are approved for a game you follow',
  },
  {
    type: NotificationType.FOLLOWED_GAME_NEW_PC_LISTING,
    label: 'New PC Reports for Followed Games',
    description: 'When PC Reports are approved for a game you follow',
  },
  {
    type: NotificationType.NEW_DEVICE_LISTING,
    label: 'New Reports for Your Devices',
    description: 'When Handheld Reports are approved for a device you own',
  },
  {
    type: NotificationType.NEW_SOC_LISTING,
    label: 'New Reports for Your SoCs',
    description: 'When Handheld Reports are approved for a device with a SoC you own',
  },
  {
    type: NotificationType.GAME_SUBMISSION_REVIEWED,
    label: 'Game Submission Reviewed',
    description: 'When a game you submitted is approved or rejected',
  },
  {
    type: NotificationType.GAME_ADDED,
    label: 'New Games',
    description: 'When new games are added',
  },
  {
    type: NotificationType.EMULATOR_UPDATED,
    label: 'Emulator Updates',
    description: 'When emulators are updated',
  },
  {
    type: NotificationType.FEATURE_ANNOUNCEMENT,
    label: 'Announcements and Releases',
    description: 'New features, announcements and new app versions',
  },
  {
    type: NotificationType.MAINTENANCE_NOTICE,
    label: 'Maintenance',
    description: 'Planned maintenance and downtime',
  },
  {
    type: NotificationType.POLICY_UPDATE,
    label: 'Policy Updates',
    description: 'Changes to the terms of service and policies',
  },
  {
    type: NotificationType.WEEKLY_DIGEST,
    label: 'Weekly Digest',
    description: 'A weekly summary of activity',
  },
  {
    type: NotificationType.MONTHLY_ACTIVE_BONUS,
    label: 'Monthly Activity Bonus',
    description: 'When a monthly activity bonus is awarded',
  },
  {
    type: NotificationType.LISTING_APPROVED,
    label: 'Report Approved',
    description: 'When one of your reports is approved',
  },
  {
    type: NotificationType.LISTING_REJECTED,
    label: 'Report Rejected',
    description: 'When one of your reports is rejected',
  },
  {
    type: NotificationType.LISTING_DEVELOPER_VERIFIED,
    label: 'Report Verified by a Developer',
    description: 'When an emulator developer verifies one of your reports',
  },
  {
    type: NotificationType.REPORT_STATUS_CHANGED,
    label: 'Abuse Report Reviewed',
    description: 'When an abuse report you filed is reviewed',
  },
  {
    type: NotificationType.REPORT_CREATED,
    label: 'New Abuse Reports (moderators)',
    description: 'When someone files an abuse report about a Handheld or PC Report',
  },
  {
    type: NotificationType.CONTENT_FLAGGED,
    label: 'Content Flagged',
    description: 'When your content is flagged',
  },
  {
    type: NotificationType.ACCOUNT_WARNING,
    label: 'Account Warnings',
    description: 'Warnings about your account',
  },
  {
    type: NotificationType.ROLE_CHANGED,
    label: 'Role Changes',
    description: 'When your account role changes',
  },
  {
    type: NotificationType.USER_BANNED,
    label: 'Account Banned',
    description: 'When your account is banned',
  },
  {
    type: NotificationType.USER_UNBANNED,
    label: 'Ban Lifted',
    description: 'When a ban on your account is lifted',
  },
  {
    type: NotificationType.VERIFIED_DEVELOPER,
    label: 'Verified Developer',
    description: 'When you are verified as a developer for an emulator',
  },
]

export const PREFERENCE_NOTIFICATION_TYPES: readonly NotificationType[] =
  NOTIFICATION_PREFERENCE_ITEMS.map((item) => item.type)

// Category headings, in display order.
export const NOTIFICATION_CATEGORY_DETAILS: readonly {
  category: NotificationCategory
  title: string
  description: string
}[] = [
  {
    category: NotificationCategory.ENGAGEMENT,
    title: 'Engagement',
    description: 'People interacting with your reports and comments',
  },
  {
    category: NotificationCategory.CONTENT,
    title: 'New Content',
    description: 'New reports and games you care about',
  },
  {
    category: NotificationCategory.SYSTEM,
    title: 'System',
    description: 'Announcements, releases and policy updates',
  },
  {
    category: NotificationCategory.MODERATION,
    title: 'Moderation',
    description: 'Reviews of your content and your account',
  },
]
