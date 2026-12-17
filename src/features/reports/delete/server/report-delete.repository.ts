import { type ListingType } from '@/schemas/common'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import {
  HANDHELD_DELETE_TARGET_SELECT,
  PC_DELETE_TARGET_SELECT,
} from './persistence/report-delete.prisma'

export interface ReportTarget {
  reportType: ListingType
  reportId: string
}

export class ReportDeleteRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  transaction<T>(operation: (repository: ReportDeleteRepository) => Promise<T>): Promise<T> {
    return this.inTransaction((tx) => operation(new ReportDeleteRepository(tx)))
  }

  async find(target: ReportTarget) {
    if (target.reportType === 'handheld') {
      const report = await this.prisma.listing.findUnique({
        where: { id: target.reportId },
        select: HANDHELD_DELETE_TARGET_SELECT,
      })
      return report ? { ...report, reportType: target.reportType } : null
    }
    const report = await this.prisma.pcListing.findUnique({
      where: { id: target.reportId },
      select: PC_DELETE_TARGET_SELECT,
    })
    return report ? { ...report, reportType: target.reportType } : null
  }

  async delete(target: ReportTarget): Promise<void> {
    if (target.reportType === 'handheld') {
      await this.prisma.listing.delete({ where: { id: target.reportId } })
    } else {
      await this.prisma.pcListing.delete({ where: { id: target.reportId } })
    }
  }
}
