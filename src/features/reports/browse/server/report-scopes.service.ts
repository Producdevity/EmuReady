import {
  type HandheldFilters,
  type PcFilters,
  type ReportFilters,
  type SettingFilter,
} from '@/features/reports/browse/shared/report-filters.schemas'
import { type ReportScope } from '@/features/reports/server/report-counts.repository'
import {
  type HandheldListFilters,
  type PcListFilters,
  type ReportListService,
} from '@/features/reports/server/report-list.service'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { INTEGRATED_GRAPHICS_ID } from '@/features/reports/shared/pc-graphics'
import { toPrismaCustomFieldValue } from '@/server/utils/prisma-json'
import { ApprovalStatus } from '@orm/client'
import { type FilterOptionsRepository } from './filter-options.repository'
import { type ReportSettingsRepository } from './report-settings.repository'
import { readAnswer } from './setting-answers'

type ListQuery =
  { type: 'handheld'; filters: HandheldListFilters } | { type: 'pc'; filters: PcListFilters }

/** Turns the filters of the browse pages into the query every number and list on them shares. */
export class ReportScopesService {
  constructor(
    private readonly lists: Pick<ReportListService, 'filtersFor'>,
    private readonly options: FilterOptionsRepository,
    private readonly settings: ReportSettingsRepository,
  ) {}

  async scope(filters: ReportFilters, viewer: ListViewer): Promise<ReportScope> {
    const [query, visible] = await Promise.all([
      this.listQuery(filters),
      this.lists.filtersFor(viewer),
    ])
    return query.type === 'handheld'
      ? { type: 'handheld', where: visible.handheld(query.filters) }
      : { type: 'pc', where: visible.pc(query.filters) }
  }

  async listQuery(filters: ReportFilters): Promise<ListQuery> {
    return filters.type === 'handheld'
      ? { type: 'handheld', filters: await this.handheldFilters(filters) }
      : { type: 'pc', filters: await this.pcFilters(filters) }
  }

  async chipsOfDevices(deviceIds: string[]) {
    const devices = await this.options.devices(deviceIds)
    const chips = new Map(devices.flatMap(({ soc }) => (soc ? [[soc.id, soc]] : [])))
    return [...chips.values()]
  }

  private async sharedFilters(filters: ReportFilters) {
    return {
      gameId: filters.gameId,
      systemIds: filters.systemIds,
      emulatorIds: filters.emulatorIds,
      ranks: filters.ratings,
      myListings: filters.onlyMine,
      approvalStatus: ApprovalStatus.APPROVED,
      settings: await this.settingAnswers(filters.type, filters.settings),
      ...(filters.searchTitles ? { gameTitle: filters.search } : { search: filters.search }),
    }
  }

  private async handheldFilters(filters: HandheldFilters): Promise<HandheldListFilters> {
    const [shared, sameChips] = await Promise.all([
      this.sharedFilters(filters),
      filters.sameChip && filters.deviceIds.length > 0
        ? this.chipsOfDevices(filters.deviceIds)
        : [],
    ])
    return {
      ...shared,
      deviceIds: filters.deviceIds,
      socIds: [...filters.socIds, ...sameChips.map((chip) => chip.id)],
    }
  }

  private async pcFilters(filters: PcFilters): Promise<PcListFilters> {
    return {
      ...(await this.sharedFilters(filters)),
      gpuIds: filters.gpuIds.filter((id) => id !== INTEGRATED_GRAPHICS_ID),
      integratedGraphics: filters.gpuIds.includes(INTEGRATED_GRAPHICS_ID),
      cpuIds: filters.cpuIds,
      osFilter: filters.os,
      memoryMin: filters.minMemory,
      memoryMax: filters.maxMemory,
      includeWindowsGames: filters.gameId !== undefined,
    }
  }

  private async settingAnswers(type: ReportScope['type'], settings: SettingFilter[]) {
    if (settings.length === 0) return []
    const fieldIds = settings.map((setting) => setting.fieldId)
    const [fields, answers] = await Promise.all([
      this.settings.fieldsByIds(fieldIds),
      this.settings.storedAnswers({ type, where: {} }, fieldIds),
    ])
    return settings.map(({ fieldId, values }) => {
      const field = fields.find((candidate) => candidate.id === fieldId)
      const matching = answers.filter((answer) => {
        if (!field || answer.fieldId !== fieldId) return false
        const read = readAnswer(field, answer.value)
        return read !== null && values.includes(read.key)
      })
      return { fieldId, values: matching.map(({ value }) => toPrismaCustomFieldValue(value)) }
    })
  }
}
