import { ResourceError } from '@/lib/errors'
import { applyTrustAction } from '@/lib/trust/service'
import { refreshReportCaches } from '@/server/cache/report-caches'
import { checkSpamContent } from '@/server/utils/spam-check'
import { TrustAction } from '@orm'
import { type PrismaClient } from '@orm/client'
import { ReportCreateRepository, type CreateReportInput } from './report-create.repository'

interface SpamChallenge {
  token?: string | null
  headers?: Headers
}

export class ReportCreateService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repository: ReportCreateRepository,
  ) {}

  async create(input: CreateReportInput, spamChallenge?: SpamChallenge) {
    const authorId = input.author.id
    if (!(await this.repository.authorExists(authorId))) {
      return ResourceError.user.notInDatabase(authorId)
    }

    await checkSpamContent({
      prisma: this.prisma,
      userId: authorId,
      content: input.report.notes ?? '',
      entityType: input.reportType === 'handheld' ? 'listing' : 'pcListing',
      challengeMode: spamChallenge ? 'challenge' : 'block',
      humanVerificationToken: spamChallenge?.token,
      headers: spamChallenge?.headers,
    })

    const created = await this.repository.create(input)

    await applyTrustAction({
      userId: authorId,
      action: TrustAction.LISTING_CREATED,
      context:
        created.reportType === 'handheld' ? { listingId: created.id } : { pcListingId: created.id },
    })
    await refreshReportCaches([created])
    return created
  }
}

export function createReportCreateService(prisma: PrismaClient) {
  return new ReportCreateService(prisma, new ReportCreateRepository(prisma))
}
