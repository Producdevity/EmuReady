import { type z } from 'zod'
import { cursorPage, type ReportPosition } from '@/features/reports/server/report-list-order'
import { encodeReportCursor } from '@/features/reports/shared/report-cursor.schemas'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { ReportHistoryRepository } from './history.repository'
import type {
  GetOwnReportsSchema,
  OwnHandheldReportsPageSchema,
  OwnPcReportsPageSchema,
} from '../shared/history.schemas'

type OwnReportsInput = z.output<typeof GetOwnReportsSchema>

interface OwnReportRecord extends ReportPosition {
  upvoteCount: number
  downvoteCount: number
}

/** The signed-in author's reports as the app reads them. */
class OwnReportsService {
  constructor(
    private readonly repository: Pick<
      ReportHistoryRepository,
      'ownHandheldReports' | 'ownPcReports'
    >,
  ) {}

  async handheld(
    authorId: string,
    input: OwnReportsInput,
  ): Promise<z.output<typeof OwnHandheldReportsPageSchema>> {
    return toPage(await this.repository.ownHandheldReports(toQuery(authorId, input)), input.limit)
  }

  async pc(
    authorId: string,
    input: OwnReportsInput,
  ): Promise<z.output<typeof OwnPcReportsPageSchema>> {
    return toPage(await this.repository.ownPcReports(toQuery(authorId, input)), input.limit)
  }
}

function toQuery(authorId: string, { status, cursor, limit }: OwnReportsInput) {
  return { authorId, status, after: cursor, take: limit + 1 }
}

function toPage<Report extends OwnReportRecord>(records: Report[], limit: number) {
  const { items, next } = cursorPage(records, limit)
  return { items: items.map(toOwnReport), nextCursor: next && encodeReportCursor(next) }
}

function toOwnReport<Report extends OwnReportRecord>({
  upvoteCount,
  downvoteCount,
  ...report
}: Report) {
  return {
    ...report,
    upVotes: upvoteCount,
    downVotes: downvoteCount,
  }
}

export function createOwnReportsService(prisma: PrismaRepositoryClient): OwnReportsService {
  return new OwnReportsService(new ReportHistoryRepository(prisma))
}
