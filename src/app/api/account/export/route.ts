import { auth } from '@clerk/nextjs/server'
import { connection, NextResponse } from 'next/server'
import { AccountExportRepository } from '@/features/accounts/server/account-export.repository'
import { NotificationInboxService } from '@/features/notifications/server/inbox/notification-inbox.service'
import { prisma } from '@/server/db'

export async function GET() {
  await connection()

  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const repository = new AccountExportRepository(prisma)
    const user = await repository.profile(userId)
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })
    const content = await repository.content(user.id)

    // The 100 most recent, rendered as in the inbox: newer notifications store only params.
    const inbox = await new NotificationInboxService(prisma).list(user.id, { limit: 100 })
    const notifications = inbox.notifications.map((notification) => ({
      id: notification.id,
      type: notification.type,
      title: notification.title,
      message: notification.message,
      actionUrl: notification.actionUrl,
      isRead: notification.isRead,
      createdAt: notification.createdAt,
    }))

    const exportData = {
      exportDate: new Date().toISOString(),
      userData: {
        profile: user,
        statistics: {
          totalListings: content.listings.length,
          totalPcListings: content.pcListings.length,
          totalComments: content.comments.length,
          totalPcComments: content.pcComments.length,
          totalVotes: content.votes.length,
          totalPcVotes: content.pcVotes.length,
          totalCommentVotes: content.commentVotes.length,
          totalPcCommentVotes: content.pcCommentVotes.length,
        },
      },
      content: { ...content, notifications },
    }

    return new NextResponse(JSON.stringify(exportData, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="emuready-data-export-${new Date().toISOString().split('T')[0]}.json"`,
      },
    })
  } catch (error) {
    console.error('Data export error:', error)
    return NextResponse.json({ error: 'Failed to export data' }, { status: 500 })
  }
}
