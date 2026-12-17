import { createReportConfigService } from '@/features/reports/config/server/report-config.service'
import { createReportDetailService } from '@/features/reports/list/server/report-detail.service'
import { createReportListService } from '@/features/reports/list/server/report-list.service'
import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import { type ListingType } from '@/schemas/common'
import { type PrismaClient } from '@orm/client'

export function reportLists(prisma: PrismaClient) {
  return createReportListService(prisma, createUserBlockService(prisma))
}

export function reportDetails(prisma: PrismaClient) {
  return createReportDetailService(prisma, createUserBlockService(prisma))
}

export function reportConfigs(prisma: PrismaClient, reportType: ListingType) {
  return createReportConfigService(prisma, reportType, createUserBlockService(prisma))
}
