import { type ReportSnapshot } from '@/features/notifications/shared/notification-params.schemas'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { getSocLabel } from '@/utils/soc-label'
import { type ApprovalStatus, NotificationSubjectType } from '@orm'
import {
  COMMENT_SUBJECT_SELECT,
  GAME_SUBJECT_SELECT,
  type GameSubjectRecord,
  LISTING_SUBJECT_SELECT,
  type ListingSubjectRecord,
  PC_COMMENT_SUBJECT_SELECT,
  PC_LISTING_SUBJECT_SELECT,
  type PcListingSubjectRecord,
} from '../persistence/notification-subject.selects'

export type ReportSubjectType =
  | typeof NotificationSubjectType.LISTING
  | typeof NotificationSubjectType.PC_LISTING

export type CommentSubjectType =
  | typeof NotificationSubjectType.COMMENT
  | typeof NotificationSubjectType.PC_COMMENT

interface NamedSubject {
  id: string
  name: string
}

export interface ReportSubject {
  subjectType: ReportSubjectType
  authorId: string | null
  status: ApprovalStatus
  gameId: string
  // Handheld Reports only.
  device: NamedSubject | null
  soc: NamedSubject | null
  snapshot: ReportSnapshot
}

export interface CommentSubject {
  id: string
  authorId: string
  reportSubjectType: ReportSubjectType
  reportId: string
}

function brandedName(hardware: { modelName: string; brand: { name: string } }): string {
  return `${hardware.brand.name} ${hardware.modelName}`
}

function toListingSubject(record: ListingSubjectRecord): ReportSubject {
  return {
    subjectType: NotificationSubjectType.LISTING,
    authorId: record.authorId,
    status: record.status,
    gameId: record.gameId,
    device: { id: record.device.id, name: brandedName(record.device) },
    soc: record.device.soc
      ? {
          id: record.device.soc.id,
          name: getSocLabel(record.device.soc),
        }
      : null,
    snapshot: {
      reportType: 'handheld',
      id: record.id,
      gameTitle: record.game.title,
      hardware: brandedName(record.device),
      emulator: record.emulator.name,
    },
  }
}

function toPcListingSubject(record: PcListingSubjectRecord): ReportSubject {
  const gpu = record.gpu ? brandedName(record.gpu) : 'integrated graphics'
  return {
    subjectType: NotificationSubjectType.PC_LISTING,
    authorId: record.authorId,
    status: record.status,
    gameId: record.gameId,
    device: null,
    soc: null,
    snapshot: {
      reportType: 'pc',
      id: record.id,
      gameTitle: record.game.title,
      hardware: `${brandedName(record.cpu)} / ${gpu}`,
      emulator: record.emulator.name,
    },
  }
}

export class NotificationSubjectRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async findReport(subjectType: ReportSubjectType, id: string): Promise<ReportSubject | null> {
    if (subjectType === NotificationSubjectType.LISTING) {
      const listing = await this.prisma.listing.findUnique({
        where: { id },
        select: LISTING_SUBJECT_SELECT,
      })
      return listing ? toListingSubject(listing) : null
    }
    const pcListing = await this.prisma.pcListing.findUnique({
      where: { id },
      select: PC_LISTING_SUBJECT_SELECT,
    })
    return pcListing ? toPcListingSubject(pcListing) : null
  }

  // A deleted comment is not a subject: its votes and replies notify nobody.
  async findComment(subjectType: CommentSubjectType, id: string): Promise<CommentSubject | null> {
    if (subjectType === NotificationSubjectType.COMMENT) {
      const comment = await this.prisma.comment.findFirst({
        where: { id, deletedAt: null },
        select: COMMENT_SUBJECT_SELECT,
      })
      return comment
        ? {
            id: comment.id,
            authorId: comment.userId,
            reportSubjectType: NotificationSubjectType.LISTING,
            reportId: comment.listingId,
          }
        : null
    }
    const comment = await this.prisma.pcListingComment.findFirst({
      where: { id, deletedAt: null },
      select: PC_COMMENT_SUBJECT_SELECT,
    })
    return comment
      ? {
          id: comment.id,
          authorId: comment.userId,
          reportSubjectType: NotificationSubjectType.PC_LISTING,
          reportId: comment.pcListingId,
        }
      : null
  }

  async findGame(id: string): Promise<GameSubjectRecord | null> {
    return this.prisma.game.findUnique({ where: { id }, select: GAME_SUBJECT_SELECT })
  }
}
