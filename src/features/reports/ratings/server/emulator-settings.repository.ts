import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type Prisma } from '@orm/client'
import {
  COMPARABLE_FIELD_SELECT,
  COMPARABLE_FIELD_WHERE,
  GOOD_RATING_WHERE,
  ratedReportsWhere,
} from './persistence/report-ratings.prisma'

function goodReportsWhere(emulatorId: string, showNsfw: boolean): Prisma.ListingWhereInput {
  return { AND: [ratedReportsWhere({ emulatorIds: [emulatorId] }, showNsfw), GOOD_RATING_WHERE] }
}

export class EmulatorSettingsRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  fields(emulatorId: string) {
    return this.prisma.customFieldDefinition.findMany({
      where: { emulatorId, ...COMPARABLE_FIELD_WHERE },
      select: COMPARABLE_FIELD_SELECT,
    })
  }

  countGoodReports(emulatorId: string, showNsfw: boolean): Promise<number> {
    return this.prisma.listing.count({ where: goodReportsWhere(emulatorId, showNsfw) })
  }

  countAnswers(emulatorId: string, fieldIds: string[], showNsfw: boolean) {
    return this.prisma.listingCustomFieldValue.groupBy({
      by: ['customFieldDefinitionId', 'value'],
      where: {
        customFieldDefinitionId: { in: fieldIds },
        listing: goodReportsWhere(emulatorId, showNsfw),
      },
      _count: { _all: true },
    })
  }
}
