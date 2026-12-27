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

function render(
  type: NotificationType,
  params: unknown,
  actorCount = 1,
  actorName: string | null = 'Alice',
  eventCount = 1,
) {
  return renderNotification({ type, params, actorName, actorCount, eventCount })
}

describe('renderNotification', () => {
  it('names the game, device and emulator for Handheld Reports', () => {
    const result = render(NotificationType.LISTING_COMMENT, {
      kind: 'report',
      report: handheld,
      commentId: 'comment-1',
    })
    expect(result).toEqual({
      title: 'New comment on your Handheld Report',
      message:
        'Alice commented on your Handheld Report for Metroid Prime on Retroid Pocket 5 with Dolphin.',
      actionUrl: '/listings/report-1#comment-comment-1',
    })
  })

  it('names the CPU and GPU for PC Reports', () => {
    const result = render(NotificationType.LISTING_VOTE_UP, {
      kind: 'report',
      report: pc,
      commentId: null,
    })
    expect(result).toEqual({
      title: 'New upvote on your PC Report',
      message:
        'Alice upvoted your PC Report for Bloodborne on Ryzen 7 7800X3D / RTX 4070 with shadPS4.',
      actionUrl: '/pc-listings/pc-1',
    })
  })

  it('links a PC Report comment to the comment', () => {
    const result = render(NotificationType.LISTING_COMMENT, {
      kind: 'report',
      report: pc,
      commentId: 'comment-1',
    })
    expect(result).toEqual({
      title: 'New comment on your PC Report',
      message:
        'Alice commented on your PC Report for Bloodborne on Ryzen 7 7800X3D / RTX 4070 with shadPS4.',
      actionUrl: '/pc-listings/pc-1#comment-comment-1',
    })
  })

  it.each([
    [1, 'New upvote on your comment', 'Alice upvoted'],
    [2, '2 people upvoted your comment', 'Alice and 1 other person upvoted'],
    [5, '5 people upvoted your comment', 'Alice and 4 other people upvoted'],
  ])('collapses %i actors into one notification', (count, title, messageStart) => {
    const result = render(
      NotificationType.COMMENT_UPVOTED,
      { kind: 'report', report: handheld, commentId: 'comment-1' },
      count,
    )
    expect(result.title).toBe(title)
    expect(result.message.startsWith(messageStart)).toBe(true)
  })

  it('says PC Report when a developer verifies a PC Report', () => {
    const result = render(NotificationType.LISTING_DEVELOPER_VERIFIED, {
      kind: 'report',
      report: pc,
      commentId: null,
    })
    expect(result).toEqual({
      title: 'Your PC Report was verified by a developer',
      message:
        'Alice verified your PC Report for Bloodborne on Ryzen 7 7800X3D / RTX 4070 with shadPS4.',
      actionUrl: '/pc-listings/pc-1',
    })
  })

  it('falls back to "Someone" when no actor still has an account', () => {
    const result = render(
      NotificationType.COMMENT_REPLY,
      { kind: 'report', report: handheld, commentId: 'comment-1' },
      1,
      null,
    )
    expect(result.message.startsWith('Someone replied to your comment')).toBe(true)
  })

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
      expect(render(NotificationType.NEW_DEVICE_LISTING, params, 1, 'Alice', 1)).toEqual({
        title: `New Handheld Report for ${target.name}`,
        message: `A new Handheld Report was approved for ${target.name}, ${reason}.`,
        actionUrl: url,
      })
      expect(render(NotificationType.NEW_DEVICE_LISTING, params, 2, 'Alice', 3)).toEqual({
        title: `3 new Handheld Reports for ${target.name}`,
        message: `3 new Handheld Reports were approved for ${target.name}, ${reason}.`,
        actionUrl: url,
      })
    },
  )

  it('links staff to the user flag queue', () => {
    expect(
      render(NotificationType.REPORT_CREATED, { kind: 'userFlags' }, 2, 'Bob', 3),
    ).toMatchObject({
      title: '3 new user flags',
      actionUrl: '/admin/reports?type=users',
    })
  })

  it('counts new abuse reports for moderators and links to the queue', () => {
    expect(render(NotificationType.REPORT_CREATED, { kind: 'abuseReports' }, 4, 'Bob', 4)).toEqual({
      title: '4 new abuse reports',
      message: '4 new abuse reports are waiting for review.',
      actionUrl: '/admin/reports',
    })
  })

  it('uses singular wording for a single new abuse report', () => {
    expect(render(NotificationType.REPORT_CREATED, { kind: 'abuseReports' }, 1, 'Bob', 1)).toEqual({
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

  it('titles release notices with the version', () => {
    const result = render(NotificationType.FEATURE_ANNOUNCEMENT, {
      kind: 'release',
      versionName: '1.2.0',
    })
    expect(result.title).toBe('New Stable Release Available: v1.2.0')
    expect(result.message).toBe('A new stable version (v1.2.0) is now available for download.')
  })

  it('groups replies from several people', () => {
    const result = render(
      NotificationType.COMMENT_REPLY,
      { kind: 'report', report: handheld, commentId: 'comment-1' },
      3,
    )
    expect(result.title).toBe('3 people replied to your comment')
    expect(result.message).toBe(
      'Alice and 2 other people replied to your comment on the Handheld Report for Metroid Prime on Retroid Pocket 5 with Dolphin.',
    )
  })

  it('groups downvotes from several people', () => {
    const result = render(
      NotificationType.LISTING_VOTE_DOWN,
      {
        kind: 'report',
        report: pc,
        commentId: null,
      },
      2,
    )
    expect(result.title).toBe('2 people downvoted your PC Report')
    expect(result.message).toBe(
      'Alice and 1 other person downvoted your PC Report for Bloodborne on Ryzen 7 7800X3D / RTX 4070 with shadPS4.',
    )
  })

  it('counts repeated comments from one person', () => {
    const result = render(
      NotificationType.LISTING_COMMENT,
      { kind: 'report', report: handheld, commentId: 'comment-1' },
      1,
      'Alice',
      3,
    )
    expect(result.title).toBe('3 new comments on your Handheld Report')
    expect(result.message).toBe(
      'Alice left 3 comments on your Handheld Report for Metroid Prime on Retroid Pocket 5 with Dolphin.',
    )
  })

  it('counts repeated replies from one person', () => {
    const result = render(
      NotificationType.COMMENT_REPLY,
      { kind: 'report', report: pc, commentId: 'comment-1' },
      1,
      'Alice',
      2,
    )
    expect(result.title).toBe('2 new replies to your comment')
    expect(result.message).toBe(
      'Alice left 2 replies to your comment on the PC Report for Bloodborne on Ryzen 7 7800X3D / RTX 4070 with shadPS4.',
    )
  })

  it.each([
    [
      NotificationType.LISTING_VOTE_UP,
      '3 new upvotes on your Handheld Report',
      'upvoted your Handheld Report for',
    ],
    [
      NotificationType.LISTING_VOTE_DOWN,
      '3 new downvotes on your Handheld Report',
      'downvoted your Handheld Report for',
    ],
    [
      NotificationType.COMMENT_UPVOTED,
      '3 new upvotes on your comment',
      'upvoted your comment on the Handheld Report for',
    ],
    [
      NotificationType.COMMENT_DOWNVOTED,
      '3 new downvotes on your comment',
      'downvoted your comment on the Handheld Report for',
    ],
  ])('counts repeated votes from one person on %s', (type, title, messageMiddle) => {
    const result = render(
      type,
      { kind: 'report', report: handheld, commentId: 'comment-1' },
      1,
      'Alice',
      3,
    )
    expect(result.title).toBe(title)
    expect(result.message).toBe(
      `Alice ${messageMiddle} Metroid Prime on Retroid Pocket 5 with Dolphin 3 times.`,
    )
  })

  it('prefers the actor count when several people acted several times', () => {
    const result = render(
      NotificationType.LISTING_COMMENT,
      { kind: 'report', report: handheld, commentId: 'comment-1' },
      2,
      'Alice',
      5,
    )
    expect(result.title).toBe('2 people commented on your Handheld Report')
    expect(result.message.startsWith('Alice and 1 other person commented on')).toBe(true)
  })

  it('links release notices to the downloads page', () => {
    expect(
      render(NotificationType.FEATURE_ANNOUNCEMENT, { kind: 'release', versionName: '1.2.0' })
        .actionUrl,
    ).toBe('/downloads')
  })

  it('never says "listing" in user-facing text', () => {
    const samples = [
      render(NotificationType.LISTING_APPROVED, {
        kind: 'report',
        report: handheld,
        commentId: null,
      }),
      render(NotificationType.FOLLOWED_GAME_NEW_PC_LISTING, {
        kind: 'newReports',
        reportType: 'pc',
        target: { kind: 'game', id: 'game-1', name: 'Bloodborne' },
      }),
      render(
        NotificationType.NEW_SOC_LISTING,
        {
          kind: 'newReports',
          reportType: 'handheld',
          target: { kind: 'soc', id: 'soc-1', name: 'Qualcomm Snapdragon 865' },
        },
        1,
        'Alice',
        2,
      ),
      render(NotificationType.REPORT_STATUS_CHANGED, {
        kind: 'abuseReport',
        report: handheld,
        status: ReportStatus.RESOLVED,
      }),
      render(NotificationType.LISTING_DEVELOPER_VERIFIED, {
        kind: 'report',
        report: pc,
        commentId: null,
      }),
    ]
    for (const sample of samples) {
      expect(`${sample.title} ${sample.message}`.toLowerCase()).not.toContain('listing')
    }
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
