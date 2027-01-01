import { describe, expect, it } from 'vitest'
import { ApprovalStatus, NotificationType, ReportDeletionReason, ReportStatus, Role } from '@orm'
import { renderNotification } from './render'

const handheld = {
  reportType: 'handheld',
  id: 'report-1',
  gameTitle: 'Metroid Prime',
  hardware: 'Retroid Pocket 5',
  emulator: 'Dolphin',
} as const

const pc = {
  reportType: 'pc',
  id: 'pc-1',
  gameTitle: 'Bloodborne',
  hardware: 'Ryzen 7 7800X3D / RTX 4070',
  emulator: 'shadPS4',
} as const

const handheldSetup = 'Metroid Prime on Retroid Pocket 5 with Dolphin'
const pcSetup = 'Bloodborne on Ryzen 7 7800X3D / RTX 4070 with shadPS4'

interface Counts {
  actorName?: string | null
  actorCount?: number
  eventCount?: number
}

function render(type: NotificationType, params: unknown, counts: Counts = {}) {
  return renderNotification({
    type,
    params,
    actorName: 'Alice',
    actorCount: 1,
    eventCount: 1,
    ...counts,
  })
}

describe('activity on a report', () => {
  it.each([
    [
      handheld,
      'New comment on your Handheld Report',
      `Alice commented on your Handheld Report for ${handheldSetup}.`,
      '/listings/report-1#comment-comment-1',
    ],
    [
      pc,
      'New comment on your PC Report',
      `Alice commented on your PC Report for ${pcSetup}.`,
      '/pc-listings/pc-1#comment-comment-1',
    ],
  ])('names the $reportType report, its setup and links to the comment', (report, ...expected) => {
    const [title, message, actionUrl] = expected
    expect(
      render(NotificationType.LISTING_COMMENT, { kind: 'report', report, commentId: 'comment-1' }),
    ).toEqual({ title, message, actionUrl })
  })

  const people = { actorCount: 3, eventCount: 5 }
  const repeats = { actorCount: 1, eventCount: 3 }
  const label = 'Handheld Report'
  const onComment = `your comment on the ${label} for ${handheldSetup}`
  const onReport = `your ${label} for ${handheldSetup}`
  const threePeople = 'Alice and 2 other people'

  it.each([
    [
      NotificationType.LISTING_COMMENT,
      [`3 people commented on your ${label}`, `${threePeople} commented on ${onReport}.`],
      [`3 new comments on your ${label}`, `Alice left 3 comments on ${onReport}.`],
    ],
    [
      NotificationType.COMMENT_REPLY,
      ['3 people replied to your comment', `${threePeople} replied to ${onComment}.`],
      ['3 new replies to your comment', `Alice left 3 replies to ${onComment}.`],
    ],
    [
      NotificationType.LISTING_VOTE_UP,
      [`3 people upvoted your ${label}`, `${threePeople} upvoted ${onReport}.`],
      [`3 new upvotes on your ${label}`, `Alice upvoted ${onReport} 3 times.`],
    ],
    [
      NotificationType.LISTING_VOTE_DOWN,
      [`3 people downvoted your ${label}`, `${threePeople} downvoted ${onReport}.`],
      [`3 new downvotes on your ${label}`, `Alice downvoted ${onReport} 3 times.`],
    ],
    [
      NotificationType.COMMENT_UPVOTED,
      ['3 people upvoted your comment', `${threePeople} upvoted ${onComment}.`],
      ['3 new upvotes on your comment', `Alice upvoted ${onComment} 3 times.`],
    ],
    [
      NotificationType.COMMENT_DOWNVOTED,
      ['3 people downvoted your comment', `${threePeople} downvoted ${onComment}.`],
      ['3 new downvotes on your comment', `Alice downvoted ${onComment} 3 times.`],
    ],
  ])('%s counts people first, then repeats by one person', (type, byPeople, byRepeats) => {
    const params = { kind: 'report', report: handheld, commentId: 'comment-1' }
    const grouped = render(type, params, people)
    const repeated = render(type, params, repeats)

    expect([grouped.title, grouped.message]).toEqual(byPeople)
    expect([repeated.title, repeated.message]).toEqual(byRepeats)
  })

  it.each([
    ['one other person', { actorCount: 2 }, 'Alice and 1 other person upvoted'],
    ['nobody who still has an account', { actorName: null }, 'Someone upvoted'],
  ])('names %s', (_case, counts, start) => {
    const params = { kind: 'report', report: handheld, commentId: null }
    expect(render(NotificationType.LISTING_VOTE_UP, params, counts).message).toBe(
      `${start} ${onReport}.`,
    )
  })

  it.each([
    [NotificationType.LISTING_VOTE_UP, 'New upvote on your PC Report', 'Alice upvoted your'],
    [NotificationType.LISTING_APPROVED, 'Your PC Report was approved', null],
    [
      NotificationType.LISTING_DEVELOPER_VERIFIED,
      'Your PC Report was verified by a developer',
      'Alice verified your',
    ],
  ])('links %s to the PC report', (type, title, start) => {
    const report = `PC Report for ${pcSetup}`
    expect(render(type, { kind: 'report', report: pc, commentId: null })).toEqual({
      title,
      message: start ? `${start} ${report}.` : `Your ${report} was approved.`,
      actionUrl: '/pc-listings/pc-1',
    })
  })
})

describe('other notifications', () => {
  it('includes the rejection reason', () => {
    const result = render(NotificationType.LISTING_REJECTED, {
      kind: 'reportRejected',
      report: pc,
      reason: 'Missing settings',
    })
    expect(result.message).toBe(
      'Your PC Report for Bloodborne on Ryzen 7 7800X3D / RTX 4070 with shadPS4 was rejected. Reason: Missing settings',
    )
  })

  it.each([
    [ReportDeletionReason.DUPLICATE, 'was deleted by a moderator. Reason: Duplicate.'],
    [ReportDeletionReason.AUTHOR_REQUEST, 'was deleted at your request.'],
  ])('tells the author why a report was deleted: %s', (reason, ending) => {
    const result = render(NotificationType.LISTING_DELETED, {
      kind: 'reportDeleted',
      report: handheld,
      reason,
    })
    expect(result.message).toBe(
      `Your Handheld Report for Metroid Prime on Retroid Pocket 5 with Dolphin ${ending}`,
    )
  })

  it('does not show a ban reason', () => {
    const result = render(NotificationType.USER_BANNED, {
      kind: 'ban',
      expiresAt: '2027-01-15T12:00:00.000Z',
    })
    expect(result).toEqual({
      title: 'Your account has been banned',
      message:
        'Your account has been banned until Jan 15, 2027, 12:00 PM UTC. See the terms of service for the rules.',
      actionUrl: '/terms',
    })
  })

  it('formats role changes and abuse report outcomes', () => {
    expect(
      render(NotificationType.ROLE_CHANGED, {
        kind: 'role',
        oldRole: Role.USER,
        newRole: Role.MODERATOR,
      }).message,
    ).toBe('Your account role changed from User to Moderator.')
    expect(
      render(NotificationType.REPORT_STATUS_CHANGED, {
        kind: 'abuseReport',
        report: handheld,
        status: ReportStatus.RESOLVED,
      }).message,
    ).toBe(
      'Your abuse report about Metroid Prime on Retroid Pocket 5 with Dolphin was marked resolved.',
    )
  })

  it.each([
    [
      'game',
      { kind: 'game', id: 'game-1', name: 'Metroid Prime' },
      'a game you follow',
      '/games/game-1',
    ],
    [
      'device',
      { kind: 'device', id: 'device-1', name: 'Retroid Pocket 5' },
      'a device you own',
      '/listings?deviceIds=device-1',
    ],
    [
      'soc',
      { kind: 'soc', id: 'soc-1', name: 'Qualcomm Snapdragon 865' },
      'a SoC in a device you own',
      '/listings?socIds=soc-1',
    ],
  ] as const)(
    'counts grouped new reports for a %s and links to them',
    (_kind, target, reason, url) => {
      const params = { kind: 'newReports', reportType: 'handheld', target }
      expect(render(NotificationType.NEW_DEVICE_LISTING, params)).toEqual({
        title: `New Handheld Report for ${target.name}`,
        message: `A new Handheld Report was approved for ${target.name}, ${reason}.`,
        actionUrl: url,
      })
      expect(render(NotificationType.NEW_DEVICE_LISTING, params, { eventCount: 3 })).toEqual({
        title: `3 new Handheld Reports for ${target.name}`,
        message: `3 new Handheld Reports were approved for ${target.name}, ${reason}.`,
        actionUrl: url,
      })
    },
  )

  it('links staff to the user flag queue', () => {
    expect(
      render(NotificationType.REPORT_CREATED, { kind: 'userFlags' }, { eventCount: 3 }),
    ).toMatchObject({
      title: '3 new user flags',
      actionUrl: '/admin/reports?type=users',
    })
  })

  it('counts new abuse reports and links staff to the queue', () => {
    const params = { kind: 'abuseReports' }
    expect(render(NotificationType.REPORT_CREATED, params, { eventCount: 4 })).toEqual({
      title: '4 new abuse reports',
      message: '4 new abuse reports are waiting for review.',
      actionUrl: '/admin/reports',
    })
    expect(render(NotificationType.REPORT_CREATED, params)).toEqual({
      title: 'New abuse report',
      message: 'A new abuse report is waiting for review.',
      actionUrl: '/admin/reports',
    })
  })

  it('renders approved and rejected game submissions', () => {
    const gameParams = { kind: 'gameSubmission', gameId: 'game-1', gameTitle: 'Metroid Prime' }
    expect(
      render(NotificationType.GAME_SUBMISSION_REVIEWED, {
        ...gameParams,
        status: ApprovalStatus.APPROVED,
      }),
    ).toEqual({
      title: 'Your game submission was approved',
      message: 'Metroid Prime was approved and added to the game library.',
      actionUrl: '/games/game-1',
    })
    expect(
      render(NotificationType.GAME_SUBMISSION_REVIEWED, {
        ...gameParams,
        status: ApprovalStatus.REJECTED,
      }),
    ).toEqual({
      title: 'Your game submission was rejected',
      message: 'Metroid Prime was not added to the game library.',
      actionUrl: null,
    })
  })

  it('renders announcements as written', () => {
    expect(
      render(NotificationType.MAINTENANCE_NOTICE, {
        kind: 'announcement',
        title: 'Maintenance tonight',
        message: 'EmuReady will be read-only for an hour.',
        actionUrl: '/changelog',
      }),
    ).toEqual({
      title: 'Maintenance tonight',
      message: 'EmuReady will be read-only for an hour.',
      actionUrl: '/changelog',
    })
  })

  it('renders an account unban', () => {
    expect(render(NotificationType.USER_UNBANNED, { kind: 'unban' })).toEqual({
      title: 'Your account ban has been lifted',
      message: 'Your account access has been restored.',
      actionUrl: '/profile',
    })
  })

  it('names the version of a release and links to the downloads', () => {
    expect(
      render(NotificationType.FEATURE_ANNOUNCEMENT, { kind: 'release', versionName: '1.2.0' }),
    ).toEqual({
      title: 'New Stable Release Available: v1.2.0',
      message: 'A new stable version (v1.2.0) is now available for download.',
      actionUrl: '/downloads',
    })
  })

  it.each([
    [NotificationType.LISTING_COMMENT, { kind: 'unknown' }],
    [NotificationType.USER_BANNED, { kind: 'ban', expiresAt: 'next week' }],
  ])('returns a generic %s notification for params it cannot read', (type, params) => {
    expect(render(type, params)).toEqual({
      title: 'Notification',
      message: 'You have a new notification.',
      actionUrl: null,
    })
  })
})
