import { NotificationType } from '@orm'

export interface NotificationSwitch {
  label: string
  /** What the switch turns on, with the names used when only some are on. */
  types: { type: NotificationType; name: string }[]
  detail?: string
  /** The saved hardware or followed games the notifications are about. */
  subject?: 'games' | 'devices' | 'chips'
}

interface NotificationSwitchGroup {
  title: string
  switches: NotificationSwitch[]
}

function single(label: string, type: NotificationType, subject?: NotificationSwitch['subject']) {
  return { label, types: [{ type, name: label }], subject }
}

/** The switches of the website. The mobile app shows one per type with the labels of the API. */
export const NOTIFICATION_SWITCH_GROUPS: NotificationSwitchGroup[] = [
  {
    title: 'My reports',
    switches: [
      single('Comments', NotificationType.LISTING_COMMENT),
      single('Helpful votes', NotificationType.LISTING_VOTE_UP),
      single('Not helpful votes', NotificationType.LISTING_VOTE_DOWN),
      {
        label: 'Approved, rejected or deleted',
        types: [
          { type: NotificationType.LISTING_APPROVED, name: 'approved' },
          { type: NotificationType.LISTING_REJECTED, name: 'rejected' },
          { type: NotificationType.LISTING_DELETED, name: 'deleted' },
        ],
      },
      single('Verified by a developer', NotificationType.LISTING_DEVELOPER_VERIFIED),
    ],
  },
  {
    title: 'My comments',
    switches: [
      single('Replies', NotificationType.COMMENT_REPLY),
      single('Upvotes', NotificationType.COMMENT_UPVOTED),
      single('Downvotes', NotificationType.COMMENT_DOWNVOTED),
    ],
  },
  {
    title: 'New reports',
    switches: [
      {
        label: 'Games I follow',
        types: [
          { type: NotificationType.FOLLOWED_GAME_NEW_LISTING, name: 'Handheld Reports' },
          { type: NotificationType.FOLLOWED_GAME_NEW_PC_LISTING, name: 'PC Reports' },
        ],
        subject: 'games',
      },
      single('My devices', NotificationType.NEW_DEVICE_LISTING, 'devices'),
      single('My chips', NotificationType.NEW_SOC_LISTING, 'chips'),
    ],
  },
  {
    title: 'EmuReady',
    switches: [
      {
        label: 'New versions and announcements',
        types: [
          { type: NotificationType.FEATURE_ANNOUNCEMENT, name: 'versions and announcements' },
          { type: NotificationType.POLICY_UPDATE, name: 'policy changes' },
        ],
        detail: 'Also changes to the policies',
      },
      single('Maintenance', NotificationType.MAINTENANCE_NOTICE),
      {
        label: 'Decisions about games I added and reports I flagged',
        types: [
          { type: NotificationType.GAME_SUBMISSION_REVIEWED, name: 'games I added' },
          { type: NotificationType.REPORT_STATUS_CHANGED, name: 'reports I flagged' },
        ],
      },
      {
        label: 'Changes to my role, and bans',
        types: [
          { type: NotificationType.ROLE_CHANGED, name: 'my role' },
          { type: NotificationType.USER_BANNED, name: 'bans' },
          { type: NotificationType.USER_UNBANNED, name: 'the end of a ban' },
        ],
      },
      single('New flagged reports', NotificationType.REPORT_CREATED),
    ],
  },
]
