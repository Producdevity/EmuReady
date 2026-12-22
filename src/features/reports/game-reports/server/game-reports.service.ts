import { type z } from 'zod'
import { type ReportPosition } from '@/features/reports/server/report-list-order'
import { type ReportListService } from '@/features/reports/server/report-list.service'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { encodeReportCursor } from '@/features/reports/shared/report-cursor.schemas'
import { calculateWilsonScore } from '@/utils/wilson-score'
import type {
  GameReportsPageSchema,
  GetGameReportsPageSchema,
  PcGameReportsPageSchema,
} from '../shared/game-reports.schemas'

/** A game's reports as the app reads them. */
export class GameReportsService {
  constructor(private readonly lists: Pick<ReportListService, 'handheldCards' | 'pcCards'>) {}

  async page(
    input: z.output<typeof GetGameReportsPageSchema>,
    viewer: ListViewer,
  ): Promise<z.output<typeof GameReportsPageSchema>> {
    return pageOf(await this.lists.handheldCards({ ...input, approvedOrOwnPending: true }, viewer))
  }

  async pcPage(
    input: z.output<typeof GetGameReportsPageSchema>,
    viewer: ListViewer,
  ): Promise<z.output<typeof PcGameReportsPageSchema>> {
    return pageOf(await this.lists.pcCards({ ...input, approvedOrOwnPending: true }, viewer))
  }
}

function pageOf<Card extends { upvoteCount: number; downvoteCount: number }>(page: {
  items: Card[]
  next: ReportPosition | null
}) {
  return {
    items: page.items.map(({ upvoteCount, downvoteCount, ...card }) => ({
      ...card,
      upVotes: upvoteCount,
      downVotes: downvoteCount,
      successRate: calculateWilsonScore(upvoteCount, downvoteCount),
    })),
    nextCursor: page.next && encodeReportCursor(page.next),
  }
}
