import { NotificationType } from '@orm'

/** Short names for the switches. The API has longer ones, which the mobile app shows. */
export const NOTIFICATION_LABELS: Partial<Record<NotificationType, string>> = {
  [NotificationType.LISTING_COMMENT]: 'Comments on my reports',
  [NotificationType.COMMENT_REPLY]: 'Replies to my comments',
  [NotificationType.LISTING_VOTE_UP]: 'Helpful votes on my reports',
  [NotificationType.LISTING_VOTE_DOWN]: 'Not helpful votes on my reports',
  [NotificationType.COMMENT_UPVOTED]: 'Votes up on my comments',
  [NotificationType.COMMENT_DOWNVOTED]: 'Votes down on my comments',
  [NotificationType.FOLLOWED_GAME_NEW_LISTING]: 'Handheld Reports for games I follow',
  [NotificationType.FOLLOWED_GAME_NEW_PC_LISTING]: 'PC Reports for games I follow',
  [NotificationType.NEW_DEVICE_LISTING]: 'Reports for my devices',
  [NotificationType.NEW_SOC_LISTING]: 'Reports for my chips',
  [NotificationType.GAME_SUBMISSION_REVIEWED]: 'Decisions about games I added',
  [NotificationType.FEATURE_ANNOUNCEMENT]: 'Announcements and releases',
  [NotificationType.MAINTENANCE_NOTICE]: 'Maintenance',
  [NotificationType.POLICY_UPDATE]: 'Policy changes',
  [NotificationType.LISTING_APPROVED]: 'My report was approved',
  [NotificationType.LISTING_REJECTED]: 'My report was rejected',
  [NotificationType.LISTING_DELETED]: 'My report was deleted',
  [NotificationType.LISTING_DEVELOPER_VERIFIED]: 'A developer verified my report',
  [NotificationType.REPORT_STATUS_CHANGED]: 'Decisions about reports I flagged',
  [NotificationType.REPORT_CREATED]: 'New flagged reports',
  [NotificationType.ROLE_CHANGED]: 'My role changed',
  [NotificationType.USER_BANNED]: 'My account was banned',
  [NotificationType.USER_UNBANNED]: 'My ban was lifted',
}
