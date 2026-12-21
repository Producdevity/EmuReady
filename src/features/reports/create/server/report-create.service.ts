import { refreshReportCaches } from '@/features/reports/server/report-caches'
import { SpamCheckService } from '@/server/utils/spam-check'
import { type PrismaClient } from '@orm/client'
import { ReportCreateRepository, type CreateReportInput } from './report-create.repository'

interface SpamChallenge {
  token?: string | null
  headers?: Headers
}

class ReportCreateService {
  constructor(
    private readonly spam: SpamCheckService,
    private readonly repository: ReportCreateRepository,
  ) {}

  async create(input: CreateReportInput, spamChallenge?: SpamChallenge) {
    const authorId = input.author.id
    await this.spam.check({
      userId: authorId,
      content: input.report.notes ?? '',
      entityType: input.reportType === 'handheld' ? 'listing' : 'pcListing',
      challengeMode: spamChallenge ? 'challenge' : 'block',
      humanVerificationToken: spamChallenge?.token,
      headers: spamChallenge?.headers,
    })

    const created = await this.repository.create(input)
    await refreshReportCaches([created])
    return created
  }
}

export function createReportCreateService(prisma: PrismaClient) {
  return new ReportCreateService(new SpamCheckService(prisma), new ReportCreateRepository(prisma))
}
