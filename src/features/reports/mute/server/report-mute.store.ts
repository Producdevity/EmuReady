import { type ReportWhere } from '@/features/reports/server/report-visibility.policy'
import { type ListingType } from '@/schemas/common'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type ReportMuteRecord } from './persistence/report-mute.prisma'

export abstract class ReportMuteStore extends PrismaRepository {
  abstract readonly reportType: ListingType

  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  abstract find(where: ReportWhere, userId: string): Promise<ReportMuteRecord | null>
  abstract save(userId: string, reportId: string, isEnabled: boolean): Promise<void>
}
