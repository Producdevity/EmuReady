import { describe, expect, it } from 'vitest'
import { NotificationType, ReportReason, ReportStatus, Role } from '@orm'
import { notificationTemplateEngine } from './templates'

describe.each([NotificationType.LISTING_COMMENT, NotificationType.COMMENT_ON_LISTING])(
  '%s report links',
  (type) => {
    it.each([
      { context: { listingId: 'handheld-1' }, path: '/listings/handheld-1' },
      { context: { pcListingId: 'pc-1' }, path: '/pc-listings/pc-1' },
    ])('links to the report and its comment at $path', ({ context, path }) => {
      expect(notificationTemplateEngine.generateTemplate(type, context).actionUrl).toBe(path)
      expect(
        notificationTemplateEngine.generateTemplate(type, { ...context, commentId: 'comment-1' })
          .actionUrl,
      ).toBe(`${path}#comment-comment-1`)
    })
  },
)

describe.each([
  NotificationType.LISTING_VOTE_UP,
  NotificationType.LISTING_VOTE_DOWN,
  NotificationType.LISTING_UPVOTED,
  NotificationType.LISTING_DOWNVOTED,
])('%s report links', (type) => {
  it.each([
    { context: { listingId: 'handheld-1' }, path: '/listings/handheld-1' },
    { context: { pcListingId: 'pc-1' }, path: '/pc-listings/pc-1' },
  ])('links to the voted report at $path', ({ context, path }) => {
    const template = notificationTemplateEngine.generateTemplate(type, context)
    expect(template.actionUrl).toBe(path)
    expect(template.title).toContain('Compatibility Report')
  })
})

describe.each([
  NotificationType.COMMENT_REPLY,
  NotificationType.REPLY_TO_COMMENT,
  NotificationType.USER_MENTION,
  NotificationType.COMMENT_UPVOTED,
  NotificationType.COMMENT_DOWNVOTED,
])('%s comment links', (type) => {
  it.each([
    { context: { listingId: 'handheld-1' }, path: '/listings/handheld-1' },
    { context: { pcListingId: 'pc-1' }, path: '/pc-listings/pc-1' },
  ])('links to the comment on $path', ({ context, path }) => {
    expect(
      notificationTemplateEngine.generateTemplate(type, { ...context, commentId: 'comment-1' })
        .actionUrl,
    ).toBe(`${path}#comment-comment-1`)
  })
})

describe('user-facing wording', () => {
  const sharedContext = {
    userName: 'Sam',
    listingTitle: 'Zelda',
    gameTitle: 'Zelda',
    deviceName: 'Retroid Pocket 5',
    socName: 'Snapdragon 865',
    emulatorName: 'Eden',
    commentText: 'Runs at 60 FPS',
    approvedBy: 'Moderator',
    rejectedBy: 'Moderator',
    rejectionReason: 'Missing details',
    contentType: 'comment',
    oldRole: Role.USER,
    newRole: Role.MODERATOR,
    reportReason: ReportReason.FAKE_LISTING,
    status: ReportStatus.UNDER_REVIEW,
  }

  it.each(
    notificationTemplateEngine.getAvailableTypes().flatMap((type) => [
      { type, kind: 'handheld', context: { ...sharedContext, listingId: 'handheld-1' } },
      { type, kind: 'PC', context: { ...sharedContext, pcListingId: 'pc-1' } },
    ]),
  )('$type ($kind) never says "listing" or "undefined"', ({ type, context }) => {
    const template = notificationTemplateEngine.generateTemplate(type, context)

    expect(`${template.title} ${template.message}`).not.toMatch(/listing|undefined/i)
  })
})

describe('REPORT_CREATED', () => {
  it('names the handheld setup and reason and links to handheld admin reports', () => {
    const template = notificationTemplateEngine.generateTemplate(NotificationType.REPORT_CREATED, {
      listingId: 'handheld-1',
      gameTitle: 'Zelda: Breath of the Wild',
      deviceName: 'Retroid Pocket 5',
      emulatorName: 'Eden',
      reportReason: ReportReason.MISLEADING_INFORMATION,
      reportId: 'report-1',
    })

    expect(template.title).toBe('Handheld Report reported')
    expect(template.message).toBe(
      'A user reported the Handheld Report for "Zelda: Breath of the Wild" on Retroid Pocket 5 with Eden. Reason: Misleading Information.',
    )
    expect(template.actionUrl).toBe(
      '/admin/reports?type=handheld&search=Zelda%3A+Breath+of+the+Wild',
    )
    expect(template.metadata).toMatchObject({ reportId: 'report-1', listingId: 'handheld-1' })
  })

  it('names the PC hardware and links to PC admin reports', () => {
    const template = notificationTemplateEngine.generateTemplate(NotificationType.REPORT_CREATED, {
      pcListingId: 'pc-1',
      gameTitle: 'Elden Ring',
      deviceName: 'ignored device',
      pcHardwareName: 'AMD Ryzen 7 7800X3D / NVIDIA RTX 4070',
      emulatorName: 'RPCS3',
      reportReason: ReportReason.SPAM,
    })

    expect(template.title).toBe('PC Report reported')
    expect(template.message).toBe(
      'A user reported the PC Report for "Elden Ring" on AMD Ryzen 7 7800X3D / NVIDIA RTX 4070 with RPCS3. Reason: Spam.',
    )
    expect(template.actionUrl).toBe('/admin/reports?type=pc&search=Elden+Ring')
  })
})

describe('ROLE_CHANGED', () => {
  it('names both roles in words', () => {
    const template = notificationTemplateEngine.generateTemplate(NotificationType.ROLE_CHANGED, {
      oldRole: Role.USER,
      newRole: Role.SUPER_ADMIN,
      changedBy: 'Admin',
    })

    expect(template.message).toBe(
      'Your account role has been changed from User to Super Admin by Admin',
    )
  })

  it('omits roles that are missing', () => {
    expect(
      notificationTemplateEngine.generateTemplate(NotificationType.ROLE_CHANGED, {}).message,
    ).toBe('Your account role has been changed')
    expect(
      notificationTemplateEngine.generateTemplate(NotificationType.ROLE_CHANGED, {
        newRole: Role.MODERATOR,
      }).message,
    ).toBe('Your account role has been changed to Moderator')
  })
})

describe('REPORT_STATUS_CHANGED', () => {
  it('shows the status in words', () => {
    expect(
      notificationTemplateEngine.generateTemplate(NotificationType.REPORT_STATUS_CHANGED, {
        status: ReportStatus.UNDER_REVIEW,
      }).message,
    ).toBe('The status of your report has changed to Under Review.')
  })
})

describe('EMULATOR_UPDATED', () => {
  it('links to the public emulator page', () => {
    expect(
      notificationTemplateEngine.generateTemplate(NotificationType.EMULATOR_UPDATED, {
        emulatorId: 'emu-1',
      }).actionUrl,
    ).toBe('/emulators?emulatorId=emu-1')
  })
})
