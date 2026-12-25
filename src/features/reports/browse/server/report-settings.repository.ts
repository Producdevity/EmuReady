import { EMULATOR_VERSION_FIELD_NAME } from '@/constants/customFields'
import { type ReportScope } from '@/features/reports/server/report-counts.repository'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type Prisma } from '@orm/client'
import { FILTERABLE_FIELD_WHERE, SETTING_FIELD_SELECT } from './persistence/report-settings.prisma'

export interface StoredAnswer {
  fieldId: string
  value: Prisma.JsonValue
  count: number
}

export interface RatedAnswer {
  value: Prisma.JsonValue
  performanceId: number
}

export class ReportSettingsRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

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

  /** Every spelling the reports use, with how often each occurs. */
  async storedAnswers(scope: ReportScope, fieldIds: string[]): Promise<StoredAnswer[]> {
    if (fieldIds.length === 0) return []
    const customFieldDefinitionId = { in: fieldIds }
    const groups =
      scope.type === 'handheld'
        ? await this.prisma.listingCustomFieldValue.groupBy({
            by: ['customFieldDefinitionId', 'value'],
            where: { customFieldDefinitionId, listing: scope.where },
            _count: { _all: true },
          })
        : await this.prisma.pcListingCustomFieldValue.groupBy({
            by: ['customFieldDefinitionId', 'value'],
            where: { customFieldDefinitionId, pcListing: scope.where },
            _count: { _all: true },
          })
    return groups.map((group) => ({
      fieldId: group.customFieldDefinitionId,
      value: group.value,
      count: group._count._all,
    }))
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
