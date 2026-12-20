import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { prisma } from '@/server/db'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import {
  VerifiedDeveloperPairs,
  VerifiedDeveloperRepository,
} from '@/server/repositories/verified-developers.repository'
import { PcOs, Role } from '@orm/client'
import { GameReportListRepository } from './game-report-list.repository'
import { GameReportListService } from './game-report-list.service'
import { type HandheldReportRecord } from './persistence/game-report-list.prisma'
import {
  GetGameHandheldReportsSchema,
  GetGamePcReportsSchema,
} from '../shared/game-report-list.schemas'

const gameId = '00000000-0000-4000-a000-000000000001'
const viewerId = '00000000-0000-4000-a000-000000000002'
const hiddenUserId = '00000000-0000-4000-a000-000000000003'
const authorId = '00000000-0000-4000-a000-000000000004'
const emulatorId = '00000000-0000-4000-c000-000000000001'
const otherEmulatorId = '00000000-0000-4000-c000-000000000002'

const anonymous: ListViewer = { id: null, role: null, permissions: null, showNsfw: false }
const member: ListViewer = {
  id: viewerId,
  role: Role.USER,
  permissions: [],
  showNsfw: false,
}
const moderator: ListViewer = {
  id: viewerId,
  role: Role.MODERATOR,
  permissions: [],
  showNsfw: false,
}

vi.mock('@/server/db', () => ({ prisma: {} }))

const reports = new GameReportListRepository(prisma)
const blocks = new UserBlockRepository(prisma)
const repository = {
  handheldPage: vi.spyOn(reports, 'handheldPage'),
  pcPage: vi.spyOn(reports, 'pcPage'),
  handheldFacetGroups: vi.spyOn(reports, 'handheldFacetGroups'),
  pcFacetGroups: vi.spyOn(reports, 'pcFacetGroups'),
  devicesByIds: vi.spyOn(reports, 'devicesByIds'),
  cpusByIds: vi.spyOn(reports, 'cpusByIds'),
  gpusByIds: vi.spyOn(reports, 'gpusByIds'),
  emulatorsByIds: vi.spyOn(reports, 'emulatorsByIds'),
  performanceScalesByIds: vi.spyOn(reports, 'performanceScalesByIds'),
}
const userBlocks = { hiddenUserIds: vi.spyOn(blocks, 'hiddenUserIds') }
const developers = new VerifiedDeveloperRepository(prisma)
const verifiedPairs = vi.spyOn(developers, 'verifiedPairs')

const service = new GameReportListService(reports, blocks, developers)

function handheldRecord(index: number, options: { banned?: boolean } = {}): HandheldReportRecord {
  return {
    id: `00000000-0000-4000-d000-${String(index).padStart(12, '0')}`,
    createdAt: new Date('2026-11-01T00:00:00.000Z'),
    successRate: 0.8,
    voteCount: 5,
    emulator: { id: emulatorId, name: 'Eden', logo: null },
    performance: { id: 1, label: 'Perfect', rank: 1, description: null },
    author: { id: authorId, name: 'Tester', userBans: options.banned ? [{ id: 'ban-1' }] : [] },
    _count: { comments: 2 },
    device: {
      id: '00000000-0000-4000-b000-000000000001',
      modelName: 'Odin 2',
      brand: { name: 'AYN' },
      soc: { name: 'Snapdragon 8 Gen 2' },
    },
  }
}

function group<Keys extends object>(keys: Keys, count: number) {
  return { ...keys, _count: { _all: count } }
}

beforeEach(() => {
  vi.clearAllMocks()
  userBlocks.hiddenUserIds.mockResolvedValue([hiddenUserId])
  repository.handheldPage.mockResolvedValue({ records: [], total: 0 })
  repository.pcPage.mockResolvedValue({ records: [], total: 0 })
  verifiedPairs.mockResolvedValue(new VerifiedDeveloperPairs([]))
})

describe('GameReportListService.handheld', () => {
  it('turns the page into skip and take, and reports real totals', async () => {
    repository.handheldPage.mockResolvedValue({ records: [handheldRecord(1)], total: 45 })

    const result = await service.handheld(
      GetGameHandheldReportsSchema.parse({ gameId, page: 3, sort: 'successRate' }),
      anonymous,
    )

    expect(repository.handheldPage).toHaveBeenCalledWith(
      expect.objectContaining({ sort: 'successRate', skip: 40, take: 20 }),
    )
    expect(result.pagination).toMatchObject({
      total: 45,
      pages: 3,
      page: 3,
      hasNextPage: false,
      hasPreviousPage: true,
    })
    expect(result.items).toHaveLength(1)
  })

  it('passes the users the viewer blocked or was blocked by to the query', async () => {
    await service.handheld(GetGameHandheldReportsSchema.parse({ gameId }), member)

    expect(userBlocks.hiddenUserIds).toHaveBeenCalledWith(viewerId)
    expect(repository.handheldPage).toHaveBeenCalledWith(
      expect.objectContaining({
        viewer: { ...member, hiddenUserIds: [hiddenUserId] },
      }),
    )
  })

  it('does not look up blocks for anonymous viewers', async () => {
    await service.handheld(GetGameHandheldReportsSchema.parse({ gameId }), anonymous)

    expect(userBlocks.hiddenUserIds).not.toHaveBeenCalled()
    expect(repository.handheldPage).toHaveBeenCalledWith(
      expect.objectContaining({ viewer: { ...anonymous, hiddenUserIds: [] } }),
    )
  })

  it('marks banned authors only for moderators', async () => {
    repository.handheldPage.mockResolvedValue({
      records: [handheldRecord(1, { banned: true })],
      total: 1,
    })
    const input = GetGameHandheldReportsSchema.parse({ gameId })

    const forMember = await service.handheld(input, member)
    const forModerator = await service.handheld(input, moderator)

    expect(forMember.items[0]?.author).toEqual({ id: authorId, name: 'Tester', isBanned: false })
    expect(forModerator.items[0]?.author).toEqual({ id: authorId, name: 'Tester', isBanned: true })
  })

  it('marks authors who are verified developers of the report emulator', async () => {
    repository.handheldPage.mockResolvedValue({ records: [handheldRecord(1)], total: 1 })
    verifiedPairs.mockResolvedValue(new VerifiedDeveloperPairs([{ userId: authorId, emulatorId }]))

    const result = await service.handheld(GetGameHandheldReportsSchema.parse({ gameId }), anonymous)

    expect(verifiedPairs).toHaveBeenCalledWith([{ userId: authorId, emulatorId }])
    expect(result.items[0]).toMatchObject({
      isVerifiedDeveloper: true,
      commentCount: 2,
      successRate: 0.8,
      voteCount: 5,
    })
  })
})

describe('GameReportListService.pc', () => {
  it('pages PC reports with the same rules', async () => {
    repository.pcPage.mockResolvedValue({ records: [], total: 21 })

    const result = await service.pc(
      GetGamePcReportsSchema.parse({ gameId, page: 2, osList: [PcOs.LINUX] }),
      member,
    )

    expect(repository.pcPage).toHaveBeenCalledWith(
      expect.objectContaining({
        filters: expect.objectContaining({ osList: [PcOs.LINUX] }),
        viewer: { ...member, hiddenUserIds: [hiddenUserId] },
        skip: 20,
        take: 20,
      }),
    )
    expect(result.pagination).toMatchObject({ total: 21, pages: 2, hasNextPage: false })
  })
})

describe('GameReportListService.facets', () => {
  const odin = { id: 'device-odin', modelName: 'Odin 2', brand: { name: 'AYN' }, soc: null }
  const deck = { id: 'device-deck', modelName: 'Deck', brand: { name: 'Valve' }, soc: null }
  const cpu = { id: 'cpu-1', modelName: 'Ryzen 7 7840U', brand: { name: 'AMD' } }
  const gpu = { id: 'gpu-1', modelName: 'RTX 4070', brand: { name: 'NVIDIA' } }

  beforeEach(() => {
    repository.handheldFacetGroups.mockResolvedValue([
      group({ deviceId: deck.id, emulatorId, performanceId: 1 }, 2),
      group({ deviceId: odin.id, emulatorId, performanceId: 1 }, 3),
      group({ deviceId: odin.id, emulatorId: otherEmulatorId, performanceId: 5 }, 4),
      group({ deviceId: 'device-deleted', emulatorId, performanceId: 1 }, 1),
    ])
    repository.pcFacetGroups.mockResolvedValue([
      group({ cpuId: cpu.id, gpuId: gpu.id, os: PcOs.WINDOWS, emulatorId, performanceId: 1 }, 2),
      group({ cpuId: cpu.id, gpuId: null, os: PcOs.LINUX, emulatorId, performanceId: 5 }, 3),
    ])
    repository.devicesByIds.mockResolvedValue([odin, deck])
    repository.cpusByIds.mockResolvedValue([cpu])
    repository.gpusByIds.mockResolvedValue([gpu])
    repository.emulatorsByIds.mockResolvedValue([
      { id: emulatorId, name: 'Eden' },
      { id: otherEmulatorId, name: 'Citron' },
    ])
    repository.performanceScalesByIds.mockResolvedValue([
      { id: 5, label: 'Playable', rank: 5 },
      { id: 1, label: 'Perfect', rank: 1 },
    ])
  })

  it('counts every visible report and offers only what this game has, most reported first', async () => {
    const facets = await service.facets(gameId, member)

    expect(repository.handheldFacetGroups).toHaveBeenCalledWith(gameId, {
      ...member,
      hiddenUserIds: [hiddenUserId],
    })
    expect(facets.handheld.total).toBe(10)
    expect(facets.handheld.devices).toEqual([
      { ...odin, count: 7 },
      { ...deck, count: 2 },
    ])
    expect(facets.handheld.emulators).toEqual([
      { id: emulatorId, name: 'Eden', count: 6 },
      { id: otherEmulatorId, name: 'Citron', count: 4 },
    ])
    expect(facets.handheld.performance).toEqual([
      { id: 1, label: 'Perfect', rank: 1, count: 6 },
      { id: 5, label: 'Playable', rank: 5, count: 4 },
    ])
  })

  it('counts PC reports without a dedicated GPU in the total but not as a GPU', async () => {
    const facets = await service.facets(gameId, anonymous)

    expect(repository.gpusByIds).toHaveBeenCalledWith([gpu.id])
    expect(facets.pc.total).toBe(5)
    expect(facets.pc.cpus).toEqual([{ ...cpu, count: 5 }])
    expect(facets.pc.gpus).toEqual([{ ...gpu, count: 2 }])
    expect(facets.pc.os).toEqual([
      { os: PcOs.LINUX, count: 3 },
      { os: PcOs.WINDOWS, count: 2 },
    ])
    expect(facets.pc.emulators).toEqual([{ id: emulatorId, name: 'Eden', count: 5 }])
  })

  it('orders equally reported options by name', async () => {
    repository.handheldFacetGroups.mockResolvedValue([
      group({ deviceId: odin.id, emulatorId, performanceId: 1 }, 2),
      group({ deviceId: deck.id, emulatorId, performanceId: 1 }, 2),
    ])

    const facets = await service.facets(gameId, anonymous)

    expect(facets.handheld.devices.map((device) => device.id)).toEqual([odin.id, deck.id])
  })
})
