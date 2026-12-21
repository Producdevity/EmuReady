import { type ReportWhere } from '@/features/reports/server/report-visibility.policy'
import { reportMuteSelect } from './persistence/report-mute.prisma'
import { ReportMuteStore } from './report-mute.store'

export class HandheldMuteStore extends ReportMuteStore {
  readonly reportType = 'handheld'

  find(where: ReportWhere, userId: string) {
    return this.prisma.listing.findFirst({ where, select: reportMuteSelect(userId) })
  }

  async save(userId: string, listingId: string, isEnabled: boolean) {
    await this.prisma.listingNotificationPreference.upsert({
      where: { userId_listingId: { userId, listingId } },
      update: { isEnabled },
      create: { userId, listingId, isEnabled },
      select: { id: true },
    })
  }
}

export class PcMuteStore extends ReportMuteStore {
  readonly reportType = 'pc'

  find(where: ReportWhere, userId: string) {
    return this.prisma.pcListing.findFirst({ where, select: reportMuteSelect(userId) })
  }

  async save(userId: string, pcListingId: string, isEnabled: boolean) {
    await this.prisma.pcListingNotificationPreference.upsert({
      where: { userId_pcListingId: { userId, pcListingId } },
      update: { isEnabled },
      create: { userId, pcListingId, isEnabled },
      select: { id: true },
    })
  }
}
