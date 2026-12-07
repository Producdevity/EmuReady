import { NOTIFICATION_EVENTS, notificationEventEmitter } from '@/server/notifications/eventEmitter'
import type { ReportReason } from '@orm/client'

type ListingReportNotificationInput = {
  type: 'listing'
  reportId: string
  listingId: string
  reportedById: string
  reason: ReportReason
}

type PcListingReportNotificationInput = {
  type: 'pcListing'
  reportId: string
  pcListingId: string
  reportedById: string
  reason: ReportReason
}

type ReportNotificationInput = ListingReportNotificationInput | PcListingReportNotificationInput

export function emitReportCreatedNotification(input: ReportNotificationInput): void {
  notificationEventEmitter.emitNotificationEvent({
    eventType: NOTIFICATION_EVENTS.REPORT_CREATED,
    entityType: input.type === 'pcListing' ? 'pcListingReport' : 'listingReport',
    entityId: input.reportId,
    triggeredBy: input.reportedById,
    payload: {
      reportId: input.reportId,
      reportReason: input.reason,
      ...(input.type === 'pcListing'
        ? { pcListingId: input.pcListingId }
        : { listingId: input.listingId }),
    },
  })
}
