import { refreshReportCaches } from '@/features/reports/server/report-caches'
import { checkSpamContent } from '@/server/utils/spam-check'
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
    await refreshReportCaches([created])
    return created
  }
}

export function createReportCreateService(prisma: PrismaClient) {
  return new ReportCreateService(prisma, new ReportCreateRepository(prisma))
}
