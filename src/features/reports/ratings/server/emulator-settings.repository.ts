import { ReportAnswersRepository } from '@/features/reports/server/report-answers.repository'
import { type ReportScope } from '@/features/reports/server/report-counts.repository'
import {
  COMPARABLE_FIELD_SELECT,
  COMPARABLE_FIELD_WHERE,
} from './persistence/report-ratings.prisma'

export class EmulatorSettingsRepository extends ReportAnswersRepository {
  fields(emulatorId: string) {
    return this.prisma.customFieldDefinition.findMany({
      where: { emulatorId, ...COMPARABLE_FIELD_WHERE },
      select: COMPARABLE_FIELD_SELECT,
    })
  }

  countGoodReports(scope: ReportScope): Promise<number> {
    return scope.type === 'handheld'
      ? this.prisma.listing.count({ where: scope.where })
      : this.prisma.pcListing.count({ where: scope.where })
  }
}
