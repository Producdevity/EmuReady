import { type ReportScope } from '@/features/reports/server/report-counts.repository'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'

export class ReportAnswersRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }
  /** Every spelling the reports use, with how often each occurs. */
  async storedAnswers(scope: ReportScope, fieldIds: string[]) {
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
}
