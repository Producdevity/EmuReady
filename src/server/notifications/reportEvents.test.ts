import { describe, expect, it, vi } from 'vitest'
import { ReportReason } from '@orm/client'
import { NOTIFICATION_EVENTS, notificationEventEmitter } from './eventEmitter'
import { emitReportCreatedNotification } from './reportEvents'

describe('emitReportCreatedNotification', () => {
  it('sends the report reason and leaves the reporter out of the recipients', () => {
    const emit = vi.spyOn(notificationEventEmitter, 'emitNotificationEvent').mockReturnValue()

    emitReportCreatedNotification({
      type: 'pcListing',
      reportId: 'report-1',
      pcListingId: 'pc-listing-1',
      reportedById: 'reporter-1',
      reason: ReportReason.SPAM,
    })

    expect(emit).toHaveBeenCalledWith({
      eventType: NOTIFICATION_EVENTS.REPORT_CREATED,
      entityType: 'pcListingReport',
      entityId: 'report-1',
      triggeredBy: 'reporter-1',
      payload: {
        reportId: 'report-1',
        reportReason: ReportReason.SPAM,
        pcListingId: 'pc-listing-1',
      },
    })
    emit.mockRestore()
  })
})
