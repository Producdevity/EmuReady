import { NotificationType } from '@orm'

export interface NotificationSwitch {
  type: NotificationType
  label: string
  /** When the notification is sent, where the label does not say it. */
  detail?: string
  /** The saved hardware or followed games the notifications are about. */
  subject?: 'games' | 'devices' | 'chips'
}

interface NotificationSwitchGroup {
  title: string
  switches: NotificationSwitch[]
}

/** The switches of the website. The mobile app shows them with the labels of the API. */
export const NOTIFICATION_SWITCH_GROUPS: NotificationSwitchGroup[] = [
  {
    title: 'My reports',
    switches: [
      { type: NotificationType.LISTING_COMMENT, label: 'Comments' },
      { type: NotificationType.LISTING_VOTE_UP, label: 'Helpful votes' },
      { type: NotificationType.LISTING_VOTE_DOWN, label: 'Not helpful votes' },
      { type: NotificationType.LISTING_APPROVED, label: 'Approved' },
      { type: NotificationType.LISTING_REJECTED, label: 'Rejected' },
      { type: NotificationType.LISTING_DELETED, label: 'Deleted by a moderator' },
      {
        type: NotificationType.LISTING_DEVELOPER_VERIFIED,
        label: 'Verified by an emulator developer',
      },
    ],
  },
  {
    title: 'My comments',
    switches: [
      { type: NotificationType.COMMENT_REPLY, label: 'Replies' },
      { type: NotificationType.COMMENT_UPVOTED, label: 'Upvotes' },
      { type: NotificationType.COMMENT_DOWNVOTED, label: 'Downvotes' },
    ],
  },
  {
    title: 'New reports',
    switches: [
      {
        type: NotificationType.FOLLOWED_GAME_NEW_LISTING,
        label: 'Handheld Reports for games I follow',
        subject: 'games',
      },
      {
        type: NotificationType.FOLLOWED_GAME_NEW_PC_LISTING,
        label: 'PC Reports for games I follow',
        subject: 'games',
      },
      {
        type: NotificationType.NEW_DEVICE_LISTING,
        label: 'Handheld Reports for my devices',
        subject: 'devices',
      },
      {
        type: NotificationType.NEW_SOC_LISTING,
        label: 'Handheld Reports for devices with my chips',
        subject: 'chips',
      },
    ],
  },
  {
    title: 'My account',
    switches: [
      {
        type: NotificationType.GAME_SUBMISSION_REVIEWED,
        label: 'Games I added',
        detail: 'When a game is approved or rejected',
      },
      {
        type: NotificationType.REPORT_STATUS_CHANGED,
        label: 'Reports I flagged',
        detail: 'When a moderator has reviewed the flag',
      },
      { type: NotificationType.ROLE_CHANGED, label: 'Changes to my role' },
      { type: NotificationType.USER_BANNED, label: 'Account banned' },
      { type: NotificationType.USER_UNBANNED, label: 'Ban lifted' },
    ],
  },
  {
    title: 'EmuReady',
    switches: [
      { type: NotificationType.FEATURE_ANNOUNCEMENT, label: 'New versions and announcements' },
      { type: NotificationType.POLICY_UPDATE, label: 'Changes to the terms and policies' },
      {
        type: NotificationType.MAINTENANCE_NOTICE,
        label: 'Maintenance',
        detail: 'Planned maintenance and downtime',
      },
      {
        type: NotificationType.REPORT_CREATED,
        label: 'New flagged reports',
        detail: 'Only moderators get these',
      },
    ],
  },
]
