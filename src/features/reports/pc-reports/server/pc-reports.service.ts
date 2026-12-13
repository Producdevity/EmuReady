import { type z } from 'zod'
import { ResourceError } from '@/lib/errors'
import { flatCommentThread } from '@/server/api/utils/comment-thread'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { PcListingsRepository } from '@/server/repositories/pc-listings.repository'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { paginate } from '@/server/utils/pagination'
import { isModerator } from '@/utils/permissions'
import { ApprovalStatus, type Role } from '@orm/client'
import { PcReportsRepository } from './pc-reports.repository'
import { mapMobilePcReport, mapMobilePcReportDetail } from './persistence/pc-reports.prisma'
import type {
  GetMobilePcReportsSchema,
  MobilePcReportCommentThreadSchema,
  MobilePcReportDetailSchema,
  MobilePcReportsPageSchema,
} from '../shared/pc-reports.schemas'

export interface PcReportViewer {
  id: string | null
  role: Role | undefined
  showNsfw: boolean | undefined
}

export class PcReportsService {
  constructor(
    private readonly repository: PcReportsRepository,
    private readonly pcListings: PcListingsRepository,
    private readonly userBlocks: UserBlockRepository,
  ) {}

  async page(
    input: z.output<typeof GetMobilePcReportsSchema>,
    viewer: PcReportViewer,
  ): Promise<z.output<typeof MobilePcReportsPageSchema>> {
    const hiddenUserIds = viewer.id ? await this.userBlocks.hiddenUserIds(viewer.id) : []
    const result = await this.repository.page({
      gameId: input.gameId,
      search: input.search || undefined,
      systemIds: input.systemIds,
      cpuIds: input.cpuIds,
      gpuIds: input.gpuIds,
      emulatorIds: input.emulatorIds,
      performanceIds: input.performanceIds,
      osList: input.osList,
      approvalStatus: ApprovalStatus.APPROVED,
      viewerId: viewer.id ?? undefined,
      viewerRole: viewer.role,
      showNsfw: viewer.showNsfw,
      canSeeBannedUsers: viewer.role ? isModerator(viewer.role) : false,
      hiddenUserIds,
      skip: (input.page - 1) * input.limit,
      take: input.limit,
    })

    return {
      listings: result.records.map(mapMobilePcReport),
      pagination: paginate({ total: result.total, page: input.page, limit: input.limit }),
    }
  }

  async detail(
    id: string,
    viewer: Pick<PcReportViewer, 'id' | 'role'>,
  ): Promise<z.output<typeof MobilePcReportDetailSchema>> {
    const record = await this.pcListings.getByIdWithDetails(
      id,
      viewer.role ? isModerator(viewer.role) : false,
      viewer.id ?? undefined,
    )
    if (!record) return ResourceError.pcListing.notFound()

    return mapMobilePcReportDetail(record)
  }

  /** Every visible comment, oldest first, with `parentId` for the client to nest replies. */
  async commentThread(
    pcListingId: string,
    viewer: Pick<PcReportViewer, 'id' | 'role'>,
  ): Promise<z.output<typeof MobilePcReportCommentThreadSchema>> {
    const [pin, thread] = await Promise.all([
      this.pcListings.commentThreadPinContext(pcListingId),
      this.pcListings.listCommentThread(pcListingId, {
        viewerRole: viewer.role,
        viewerId: viewer.id ?? undefined,
      }),
    ])
    if (!pin) return ResourceError.pcListing.notFound()

    const comments = flatCommentThread(thread)
    const pinned = pin.pinnedCommentId
      ? comments.find((comment) => comment.id === pin.pinnedCommentId)
      : undefined

    return {
      comments,
      _count: { comments: comments.length },
      pinnedComment: pinned
        ? {
            comment: pinned,
            isReply: pinned.parentId !== null,
            parentId: pinned.parentId,
            pinnedBy: pin.pinnedByUser
              ? { id: pin.pinnedByUser.id, name: pin.pinnedByUser.name }
              : null,
            pinnedAt: pin.pinnedAt,
          }
        : null,
    }
  }
}

export function createPcReportsService(prisma: PrismaRepositoryClient): PcReportsService {
  return new PcReportsService(
    new PcReportsRepository(prisma),
    new PcListingsRepository(prisma),
    new UserBlockRepository(prisma),
  )
}
