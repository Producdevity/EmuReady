import { type GameReportFacets } from '@/features/reports/game-reports/shared/game-facets.schemas'
import { type ReportListService } from '@/features/reports/server/report-list.service'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { ApprovalStatus, type PrismaClient } from '@orm/client'
import { type GameReportFacetsRepository } from './game-report-facets.repository'

export type GameReportFacetsServiceFactory = (prisma: PrismaClient) => GameReportFacetsService

export class GameReportFacetsService {
  constructor(
    private readonly lists: Pick<ReportListService, 'handheldCountsByDevice' | 'pcCount'>,
    private readonly repository: GameReportFacetsRepository,
  ) {}

  async facets(gameId: string, viewer: ListViewer): Promise<GameReportFacets> {
    const approved = { gameId, approvalStatus: ApprovalStatus.APPROVED }
    const [groups, pcTotal] = await Promise.all([
      this.lists.handheldCountsByDevice(approved, viewer),
      this.lists.pcCount({ ...approved, includeWindowsGames: true }, viewer),
    ])
    const counts = new Map(groups.map((group) => [group.deviceId, group._count._all]))
    const devices = await this.repository.devicesByIds([...counts.keys()])

    return {
      handheld: {
        total: [...counts.values()].reduce((total, count) => total + count, 0),
        devices: devices.map((device) => ({ ...device, count: counts.get(device.id) ?? 0 })),
      },
      pc: { total: pcTotal },
    }
  }
}
