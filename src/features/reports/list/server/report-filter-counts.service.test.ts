import { describe, expect, it, vi } from 'vitest'
import {
  GetHandheldFilterCountsSchema,
  GetPcFilterCountsSchema,
} from '@/features/reports/list/shared/mobile-report-query.schemas'
import { PcOs, ApprovalStatus } from '@orm'
import { ReportFilterCountsService } from './report-filter-counts.service'

vi.mock('@/server/db', () => ({ prisma: {} }))

const VIEWER = { id: null, role: null, permissions: null }
const DEVICE = '00000000-0000-4000-a000-000000000001'
const CHIP = '00000000-0000-4000-a000-000000000002'
const CARD = '00000000-0000-4000-a000-000000000003'
const COUNTS = [3, 0, 0, 1, 0, 0, 0, 0]

function setup() {
  const handheld = vi.fn(() => ({}))
  const pc = vi.fn(() => ({}))
  const groups = (key: string | null) => [
    { key, performanceId: 12, count: 3 },
    { key, performanceId: 9, count: 1 },
  ]
  const repository = {
    rankByPerformanceId: vi.fn(
      async () =>
        new Map([
          [12, 1],
          [9, 4],
        ]),
    ),
    systemIdsByGame: async () => new Map<string, string>(),
    devices: async () => [{ id: DEVICE, socId: CHIP }],
    socs: async () => [{ id: CHIP }],
    handheldBy: vi.fn(async (column: string) => (column === 'deviceId' ? groups(DEVICE) : [])),
    pcBy: vi.fn(async (column: string) =>
      column === 'gpuId'
        ? [...groups(CARD), ...groups(null)]
        : column === 'os'
          ? groups(PcOs.LINUX)
          : [],
    ),
  }
  const service = new ReportFilterCountsService(
    { filtersFor: async () => ({ handheld, pc }) },
    repository,
  )
  return { service, repository, handheld, pc }
}
describe('ReportFilterCountsService', () => {
  it('reads hardware groups and ranks once, including a device that also matches the chip', async () => {
    const { service, repository, handheld } = setup()
    const counts = await service.handheld(
      GetHandheldFilterCountsSchema.parse({ deviceIds: [DEVICE], search: ' zelda ' }),
      VIEWER,
    )
    expect(counts).toEqual({
      systems: {},
      emulators: {},
      devices: { [DEVICE]: COUNTS },
      socs: { [CHIP]: COUNTS },
    })
    expect(repository.handheldBy.mock.calls.map(([field]) => field)).toEqual([
      'gameId',
      'emulatorId',
      'deviceId',
    ])
    expect(repository.rankByPerformanceId).toHaveBeenCalledOnce()
    expect(handheld).toHaveBeenCalledWith(
      expect.objectContaining({
        deviceIds: [DEVICE],
        search: 'zelda',
        approvalStatus: ApprovalStatus.APPROVED,
      }),
    )
  })
  it('answers PC filters with IDs the PC list accepts', async () => {
    const { service, pc } = setup()
    const counts = await service.pc(
      GetPcFilterCountsSchema.parse({ gpuIds: [CARD], osList: [PcOs.LINUX] }),
      VIEWER,
    )
    expect(counts).toEqual({
      systems: {},
      emulators: {},
      gpus: { [CARD]: COUNTS },
      cpus: {},
      os: { [PcOs.LINUX]: COUNTS },
    })
    expect(pc).toHaveBeenCalledWith(
      expect.objectContaining({ gpuIds: [CARD], osFilter: [PcOs.LINUX] }),
    )
  })
})
