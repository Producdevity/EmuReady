import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GetGamePcReportsSchema } from '@/features/reports/game-reports/shared/game-report-list.schemas'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { INTEGRATED_GRAPHICS_ID } from '@/features/reports/shared/pc-graphics'
import { prisma } from '@/server/db'
import { ApprovalStatus, PcOs, Role } from '@orm/client'
import { GameReportFacetsRepository } from './game-report-facets.repository'
import { GameReportListService } from './game-report-list.service'

vi.mock('@/server/db', () => ({ prisma: {} }))

const gameId = '00000000-0000-4000-a000-000000000001'
const emulatorId = '00000000-0000-4000-c000-000000000001'
const otherEmulatorId = '00000000-0000-4000-c000-000000000002'

const anonymous: ListViewer = { id: null, role: null, permissions: null, showNsfw: false }
const member: ListViewer = {
  id: '00000000-0000-4000-a000-000000000002',
  role: Role.USER,
  permissions: [],
  showNsfw: false,
}

const lists = {
  handheldPage: vi.fn(),
  pcPage: vi.fn(),
  handheldCombinations: vi.fn(),
  pcCombinations: vi.fn(),
}
const facetLabels = new GameReportFacetsRepository(prisma)
const labels = {
  devicesByIds: vi.spyOn(facetLabels, 'devicesByIds'),
  cpusByIds: vi.spyOn(facetLabels, 'cpusByIds'),
  gpusByIds: vi.spyOn(facetLabels, 'gpusByIds'),
  emulatorsByIds: vi.spyOn(facetLabels, 'emulatorsByIds'),
  performanceScalesByIds: vi.spyOn(facetLabels, 'performanceScalesByIds'),
}

const service = new GameReportListService(lists, facetLabels)

function group<Keys extends object>(keys: Keys, count: number) {
  return { ...keys, _count: { _all: count } }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('GameReportListService.facets', () => {
  const odin = { id: 'device-odin', modelName: 'Odin 2', brand: { name: 'AYN' }, soc: null }
  const deck = { id: 'device-deck', modelName: 'Deck', brand: { name: 'Valve' }, soc: null }
  const cpu = { id: 'cpu-1', modelName: 'Ryzen 7 7840U', brand: { name: 'AMD' } }
  const gpu = { id: 'gpu-1', modelName: 'RTX 4070', brand: { name: 'NVIDIA' } }

  beforeEach(() => {
    lists.handheldCombinations.mockResolvedValue([
      group({ deviceId: deck.id, emulatorId, performanceId: 1 }, 2),
      group({ deviceId: odin.id, emulatorId, performanceId: 1 }, 3),
      group({ deviceId: odin.id, emulatorId: otherEmulatorId, performanceId: 5 }, 4),
      group({ deviceId: 'device-deleted', emulatorId, performanceId: 1 }, 1),
    ])
    lists.pcCombinations.mockResolvedValue([
      group({ cpuId: cpu.id, gpuId: gpu.id, os: PcOs.WINDOWS, emulatorId, performanceId: 1 }, 2),
      group({ cpuId: cpu.id, gpuId: null, os: PcOs.LINUX, emulatorId, performanceId: 5 }, 3),
    ])
    labels.devicesByIds.mockResolvedValue([odin, deck])
    labels.cpusByIds.mockResolvedValue([cpu])
    labels.gpusByIds.mockResolvedValue([gpu])
    labels.emulatorsByIds.mockResolvedValue([
      { id: emulatorId, name: 'Eden', logo: 'eden.png' },
      { id: otherEmulatorId, name: 'Citron', logo: null },
    ])
    labels.performanceScalesByIds.mockResolvedValue([
      { id: 5, label: 'Playable', rank: 5 },
      { id: 1, label: 'Perfect', rank: 1 },
    ])
  })

  it('counts every visible report and offers only what this game has, most reported first', async () => {
    const facets = await service.facets(gameId, member)

    expect(lists.handheldCombinations).toHaveBeenCalledWith(
      { gameId, approvalStatus: ApprovalStatus.APPROVED },
      member,
    )
    expect(lists.pcCombinations).toHaveBeenCalledWith(
      { gameId, approvalStatus: ApprovalStatus.APPROVED, includeWindowsGames: true },
      member,
    )
    expect(facets.handheld.total).toBe(10)
    expect(facets.handheld.devices).toEqual([
      { ...odin, count: 7 },
      { ...deck, count: 2 },
    ])
    expect(facets.handheld.emulators).toEqual([
      { id: emulatorId, name: 'Eden', logo: 'eden.png', count: 6 },
      { id: otherEmulatorId, name: 'Citron', logo: null, count: 4 },
    ])
    expect(facets.handheld.performance).toEqual([
      { id: 1, label: 'Perfect', rank: 1, count: 6 },
      { id: 5, label: 'Playable', rank: 5, count: 4 },
    ])
  })

  it('counts PC reports without a GPU as integrated graphics', async () => {
    const facets = await service.facets(gameId, anonymous)

    expect(labels.gpusByIds).toHaveBeenCalledWith([gpu.id])
    expect(facets.pc.total).toBe(5)
    expect(facets.pc.cpus).toEqual([{ ...cpu, count: 5 }])
    expect(facets.pc.gpus).toEqual([{ ...gpu, count: 2 }])
    expect(facets.pc.integratedGraphicsCount).toBe(3)
    expect(facets.pc.os).toEqual([
      { os: PcOs.LINUX, count: 3 },
      { os: PcOs.WINDOWS, count: 2 },
    ])
    expect(facets.pc.emulators).toEqual([
      { id: emulatorId, name: 'Eden', logo: 'eden.png', count: 5 },
    ])
  })

  it('orders equally reported options by name', async () => {
    lists.handheldCombinations.mockResolvedValue([
      group({ deviceId: odin.id, emulatorId, performanceId: 1 }, 2),
      group({ deviceId: deck.id, emulatorId, performanceId: 1 }, 2),
    ])

    const facets = await service.facets(gameId, anonymous)

    expect(facets.handheld.devices.map((device) => device.id)).toEqual([odin.id, deck.id])
  })
})

describe('GameReportListService.pc', () => {
  it('separates integrated graphics from the chosen GPUs', async () => {
    const gpuId = '00000000-0000-4000-b000-000000000001'
    lists.pcPage.mockResolvedValue({ pcListings: [], pagination: {} })

    await service.pc(
      GetGamePcReportsSchema.parse({ gameId, gpuIds: [INTEGRATED_GRAPHICS_ID, gpuId] }),
      anonymous,
    )

    expect(lists.pcPage).toHaveBeenCalledWith(
      expect.objectContaining({ gpuIds: [gpuId], integratedGraphics: true }),
      anonymous,
    )
  })
})
