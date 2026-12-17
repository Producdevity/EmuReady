import { type ListingType } from '@/schemas/common'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type ReportWhere } from '@/server/policies/report-visibility.policy'
import { REPORT_CONFIG_SELECT, type ReportConfigRecord } from './persistence/report-config.prisma'

export abstract class ReportConfigStore extends PrismaRepository {
  abstract readonly reportType: ListingType

  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  abstract find(where: ReportWhere): Promise<ReportConfigRecord | null>

  async isVerifiedDeveloper(userId: string, emulatorId: string): Promise<boolean> {
    const verified = await this.prisma.verifiedDeveloper.findUnique({
      where: { userId_emulatorId: { userId, emulatorId } },
      select: { id: true },
    })
    return verified !== null
  }
}

export class HandheldConfigStore extends ReportConfigStore {
  readonly reportType = 'handheld'

  find(where: ReportWhere) {
    return this.prisma.listing.findFirst({ where, select: REPORT_CONFIG_SELECT })
  }
}

export class PcConfigStore extends ReportConfigStore {
  readonly reportType = 'pc'

  find(where: ReportWhere) {
    return this.prisma.pcListing.findFirst({ where, select: REPORT_CONFIG_SELECT })
  }
}
