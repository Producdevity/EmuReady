import { describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { PcListingsRepository } from '@/server/repositories/pc-listings.repository'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { ApprovalStatus, PcOs, Role } from '@orm/client'
import { PcReportsRepository } from './pc-reports.repository'
import { PcReportsService } from './pc-reports.service'
import { type MobilePcReportRecord } from './persistence/pc-reports.prisma'
import { GetMobilePcReportsSchema } from '../shared/pc-reports.schemas'

vi.mock('@/server/db', () => ({ prisma: {} }))

const VIEWER_ID = '00000000-0000-4000-a000-000000000001'
const AUTHOR_ID = '00000000-0000-4000-a000-000000000002'
const HIDDEN_ID = '00000000-0000-4000-a000-000000000003'
const PC_LISTING_ID = '00000000-0000-4000-a000-000000000010'
const CPU_ID = '00000000-0000-4000-b000-000000000001'
const GAME_ID = '00000000-0000-4000-c000-000000000001'
const SYSTEM_ID = '00000000-0000-4000-c000-000000000002'
const EMULATOR_ID = '00000000-0000-4000-d000-000000000001'
const createdAt = new Date('2026-12-01T00:00:00.000Z')

const record: MobilePcReportRecord = {
  id: PC_LISTING_ID,
  gameId: GAME_ID,
  cpuId: CPU_ID,
  gpuId: null,
  emulatorId: EMULATOR_ID,
  os: PcOs.WINDOWS,
  osVersion: '11',
  memorySize: 16,
  notes: 'Stable at 60',
  createdAt,
  upvoteCount: 7,
  downvoteCount: 2,
  game: {
    id: GAME_ID,
    title: 'Test Game',
    imageUrl: null,
    system: { id: SYSTEM_ID, name: 'Nintendo Switch' },
  },
  cpu: { id: CPU_ID, modelName: 'Ryzen 7 7800X3D', brand: { name: 'AMD' } },
  gpu: null,
  emulator: { id: EMULATOR_ID, name: 'Eden', logo: null },
  performance: { id: 1, label: 'Perfect', rank: 1 },
  author: { id: AUTHOR_ID, name: 'Author', profileImage: null },
  _count: { comments: 3 },
}

function setup() {
  const repository = new PcReportsRepository(prisma)
  const pcListings = new PcListingsRepository(prisma)
  const userBlocks = new UserBlockRepository(prisma)
  const page = vi.spyOn(repository, 'page').mockResolvedValue({ records: [record], total: 41 })
  const hiddenUserIds = vi.spyOn(userBlocks, 'hiddenUserIds').mockResolvedValue([HIDDEN_ID])
  const pinContext = vi.spyOn(pcListings, 'commentThreadPinContext')
  const thread = vi.spyOn(pcListings, 'listCommentThread')
  return {
    service: new PcReportsService(repository, pcListings, userBlocks),
    pcListings,
    page,
    hiddenUserIds,
    pinContext,
    thread,
  }
}

function comment(id: string, parentId: string | null, minutes: number) {
  return {
    id,
    content: `Comment ${id}`,
    pcListingId: PC_LISTING_ID,
    parentId,
    userId: AUTHOR_ID,
    createdAt: new Date(createdAt.getTime() + minutes * 60_000),
    updatedAt: createdAt,
    deletedAt: null,
    isEdited: false,
    score: 0,
    userVote: null,
    user: { id: AUTHOR_ID, name: 'Author', profileImage: null, role: Role.USER },
  }
}

describe('PcReportsService.page', () => {
  it('passes the filters, the viewer and their hidden authors to the repository', async () => {
    const run = setup()
    await run.service.page(
      GetMobilePcReportsSchema.parse({
        page: 3,
        limit: 10,
        search: '  zelda ',
        cpuIds: [CPU_ID],
        osList: [PcOs.LINUX],
      }),
      { id: VIEWER_ID, role: Role.USER, showNsfw: false },
    )

    expect(run.page).toHaveBeenCalledWith(
      expect.objectContaining({
        search: 'zelda',
        cpuIds: [CPU_ID],
        osList: [PcOs.LINUX],
        approvalStatus: ApprovalStatus.APPROVED,
        viewerId: VIEWER_ID,
        canSeeBannedUsers: false,
        hiddenUserIds: [HIDDEN_ID],
        skip: 20,
        take: 10,
      }),
    )
  })

  it('lets moderators see reports of banned users and skips blocks for guests', async () => {
    const run = setup()
    await run.service.page(GetMobilePcReportsSchema.parse({}), {
      id: null,
      role: Role.MODERATOR,
      showNsfw: undefined,
    })

    expect(run.hiddenUserIds).not.toHaveBeenCalled()
    expect(run.page).toHaveBeenCalledWith(
      expect.objectContaining({ canSeeBannedUsers: true, hiddenUserIds: [], viewerId: undefined }),
    )
  })

  it('maps records to the app contract with pagination', async () => {
    const run = setup()
    const result = await run.service.page(GetMobilePcReportsSchema.parse({ limit: 20 }), {
      id: null,
      role: undefined,
      showNsfw: undefined,
    })

    expect(result.pagination).toMatchObject({ total: 41, page: 1, limit: 20, pages: 3 })
    expect(result.listings[0]).toMatchObject({
      id: PC_LISTING_ID,
      upVotes: 7,
      downVotes: 2,
      commentCount: 3,
      cpu: { modelName: 'Ryzen 7 7800X3D' },
      gpu: null,
    })
  })
})

describe('PcReportsService.commentThread', () => {
  it('returns comments oldest first with the pinned reply', async () => {
    const run = setup()
    const root = comment('00000000-0000-4000-e000-000000000001', null, 2)
    const reply = comment('00000000-0000-4000-e000-000000000002', root.id, 3)
    const older = comment('00000000-0000-4000-e000-000000000003', null, 1)
    run.pinContext.mockResolvedValue({
      id: PC_LISTING_ID,
      emulatorId: EMULATOR_ID,
      pinnedCommentId: reply.id,
      pinnedAt: createdAt,
      pinnedByUser: { id: AUTHOR_ID, name: 'Author', profileImage: null, role: Role.USER },
    })
    run.thread.mockResolvedValue([root, reply, older])

    const thread = await run.service.commentThread(PC_LISTING_ID, {
      id: VIEWER_ID,
      role: Role.USER,
    })

    expect(thread.comments.map((item) => item.id)).toEqual([older.id, root.id, reply.id])
    expect(thread._count.comments).toBe(3)
    expect(thread.pinnedComment).toMatchObject({
      comment: { id: reply.id },
      isReply: true,
      parentId: root.id,
      pinnedBy: { id: AUTHOR_ID, name: 'Author' },
    })
  })

  it('rejects a report that does not exist', async () => {
    const run = setup()
    run.pinContext.mockResolvedValue(null)
    run.thread.mockResolvedValue([])

    await expect(
      run.service.commentThread(PC_LISTING_ID, { id: null, role: undefined }),
    ).rejects.toThrow()
  })
})

describe('PcReportsService.detail', () => {
  it('loads the report as the viewer and rejects one they cannot see', async () => {
    const { service, pcListings } = setup()
    const details = vi.spyOn(pcListings, 'getByIdWithDetails').mockResolvedValue(null)

    await expect(
      service.detail(PC_LISTING_ID, { id: VIEWER_ID, role: Role.MODERATOR }),
    ).rejects.toThrow()
    await expect(service.detail(PC_LISTING_ID, { id: null, role: undefined })).rejects.toThrow()

    expect(details).toHaveBeenNthCalledWith(1, PC_LISTING_ID, true, VIEWER_ID)
    expect(details).toHaveBeenNthCalledWith(2, PC_LISTING_ID, false, undefined)
  })
})
