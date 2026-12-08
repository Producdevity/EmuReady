import { describe, expect, it } from 'vitest'
import { NotificationType, ReportStatus, Role } from '@orm'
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

function render(type: NotificationType, params: unknown, actorCount = 1, actorName = 'Alice') {
  return renderNotification({ type, params, actorName, actorCount })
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

  it('falls back to "Someone" when the last actor deleted their account', () => {
    const result = renderNotification({
      type: NotificationType.COMMENT_REPLY,
      params: { kind: 'report', report: handheld, commentId: 'comment-1' },
      actorName: null,
      actorCount: 1,
    })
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

  it('does not show a ban reason', () => {
    const result = render(NotificationType.USER_BANNED, {
      kind: 'ban',
      expiresAt: '2027-01-15T12:00:00.000Z',
    })
    expect(result).toEqual({
      title: 'Your account has been banned',
      message:
        'Your account has been banned until 2027-01-15. See the terms of service for the rules.',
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
      'The status of your report about the Handheld Report for Metroid Prime on Retroid Pocket 5 with Dolphin changed to Resolved.',
    )
  })

  it('never says "listing" in user-facing text', () => {
    const samples = [
      render(NotificationType.LISTING_APPROVED, {
        kind: 'report',
        report: handheld,
        commentId: null,
      }),
      render(NotificationType.FOLLOWED_GAME_NEW_PC_LISTING, {
        kind: 'report',
        report: pc,
        commentId: null,
      }),
      render(NotificationType.NEW_DEVICE_LISTING, {
        kind: 'report',
        report: handheld,
        commentId: null,
      }),
      render(NotificationType.NEW_SOC_LISTING, {
        kind: 'report',
        report: handheld,
        commentId: null,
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

  it('returns a generic notification for params it cannot read', () => {
    expect(render(NotificationType.LISTING_COMMENT, { kind: 'unknown' })).toEqual({
      title: 'Notification',
      message: 'You have a new notification.',
      actionUrl: null,
    })
  })
})
