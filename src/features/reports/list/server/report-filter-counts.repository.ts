import { ReportCountsRepository } from '@/features/reports/server/report-counts.repository'
import { DEVICE_SOC_SELECT, SOC_ID_SELECT } from './persistence/report-filter-counts.prisma'

export class ReportFilterCountsRepository extends ReportCountsRepository {
  async devices() {
    return this.prisma.device.findMany({ select: DEVICE_SOC_SELECT })
  }

  async socs() {
    return this.prisma.soC.findMany({ select: SOC_ID_SELECT })
  }
}
