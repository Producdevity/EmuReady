import { EMULATOR_VERSION_FIELD_NAME } from '@/constants/customFields'
import { ReportAnswersRepository } from '@/features/reports/server/report-answers.repository'
import { type ReportScope } from '@/features/reports/server/report-counts.repository'
import { type Prisma } from '@orm/client'
import { FILTERABLE_FIELD_WHERE, SETTING_FIELD_SELECT } from './persistence/report-settings.prisma'

export interface RatedAnswer {
  value: Prisma.JsonValue
  performanceId: number
}

export class ReportSettingsRepository extends ReportAnswersRepository {
  fieldsOfEmulator(emulatorId: string) {
    return this.prisma.customFieldDefinition.findMany({
      where: { emulatorId, ...FILTERABLE_FIELD_WHERE },
      select: SETTING_FIELD_SELECT,
      orderBy: [
        { category: { displayOrder: 'asc' } },
        { categoryOrder: 'asc' },
        { displayOrder: 'asc' },
        { label: 'asc' },
      ],
    })
  }

  fieldsByIds(ids: string[]) {
    return this.prisma.customFieldDefinition.findMany({
      where: { id: { in: ids }, ...FILTERABLE_FIELD_WHERE },
      select: SETTING_FIELD_SELECT,
    })
  }

  async ratedAnswers(scope: ReportScope, customFieldDefinitionId: string): Promise<RatedAnswer[]> {
    if (scope.type === 'handheld') {
      const answers = await this.prisma.listingCustomFieldValue.findMany({
        where: { customFieldDefinitionId, listing: scope.where },
        select: { value: true, listing: { select: { performanceId: true } } },
      })
      return answers.map(({ value, listing }) => ({ value, performanceId: listing.performanceId }))
    }
    const answers = await this.prisma.pcListingCustomFieldValue.findMany({
      where: { customFieldDefinitionId, pcListing: scope.where },
      select: { value: true, pcListing: { select: { performanceId: true } } },
    })
    return answers.map(({ value, pcListing }) => ({
      value,
      performanceId: pcListing.performanceId,
    }))
  }

  async emulatorVersions(
    type: ReportScope['type'],
    reportIds: string[],
  ): Promise<Map<string, Prisma.JsonValue>> {
    const customFieldDefinition = { name: EMULATOR_VERSION_FIELD_NAME }
    if (type === 'handheld') {
      const answers = await this.prisma.listingCustomFieldValue.findMany({
        where: { listingId: { in: reportIds }, customFieldDefinition },
        select: { listingId: true, value: true },
      })
      return new Map(answers.map((answer) => [answer.listingId, answer.value]))
    }
    const answers = await this.prisma.pcListingCustomFieldValue.findMany({
      where: { pcListingId: { in: reportIds }, customFieldDefinition },
      select: { pcListingId: true, value: true },
    })
    return new Map(answers.map((answer) => [answer.pcListingId, answer.value]))
  }
}
