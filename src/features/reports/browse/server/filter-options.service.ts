import { type z } from 'zod'
import { PC_OS_LABELS } from '@/data/pc-os'
import { withoutOptions } from '@/features/reports/browse/shared/filter-edits'
import {
  type FilterOption,
  type GetFilterOptionsSchema,
  type GetOptionTotalsSchema,
  type OptionFilter,
  type OptionTotals,
  type SelectedOption,
  type SelectedOptionsSchema,
} from '@/features/reports/browse/shared/report-browse.schemas'
import {
  type ReportFilters,
  ReportFiltersSchema,
} from '@/features/reports/browse/shared/report-filters.schemas'
import {
  addUpRatings,
  noRatings,
  ratingsPerOption,
  totalOf,
} from '@/features/reports/server/rating-counts'
import {
  type ReportCountsRepository,
  type ReportGroup,
  type ReportScope,
} from '@/features/reports/server/report-counts.repository'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { INTEGRATED_GRAPHICS_ID } from '@/features/reports/shared/pc-graphics'
import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'
import { type ListingType } from '@/schemas/common'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { getSystemsLabel } from '@/utils/systems-label'
import { PcOs } from '@orm/client'
import { type FilterOptionsRepository } from './filter-options.repository'
import { type ReportScopesService } from './report-scopes.service'
import { type ReportSettingsService } from './report-settings.service'

type CatalogOption = Omit<FilterOption, 'ratings'>
type OptionRatings = Map<string, RatingCounts>

const TYPE_FILTERS = {
  handheld: ['deviceIds', 'socIds', 'systemIds', 'emulatorIds'],
  pc: ['gpuIds', 'cpuIds', 'os', 'systemIds', 'emulatorIds'],
} satisfies Record<ListingType, OptionFilter[]>

const optionNames = new Intl.Collator('en', { sensitivity: 'base', numeric: true })

export class FilterOptionsService {
  constructor(
    private readonly catalog: FilterOptionsRepository,
    private readonly scopes: ReportScopesService,
    private readonly counts: ReportCountsRepository,
    private readonly settings: ReportSettingsService,
  ) {}

  /** Every option of one filter with the reports it would show, those with most reports first. */
  async options(
    { filters, filter }: z.output<typeof GetFilterOptionsSchema>,
    viewer: ListViewer,
  ): Promise<FilterOption[]> {
    const [options, [ratings]] = await Promise.all([
      this.catalogOptions(filter, undefined, filters.type, viewer.showNsfw ?? false),
      this.ratings(filters, [filter], viewer),
    ])
    return options
      .map((option) => ({ ...option, ratings: ratings.get(option.id) ?? noRatings() }))
      .sort(
        (a, b) => totalOf(b.ratings) - totalOf(a.ratings) || optionNames.compare(a.name, b.name),
      )
  }

  /** The reports each option of these filters would show. An option without reports is missing. */
  async ratings(
    filters: ReportFilters,
    optionFilters: OptionFilter[],
    viewer: ListViewer,
  ): Promise<OptionRatings[]> {
    const ranks = await this.counts.rankByPerformanceId()
    return Promise.all(
      optionFilters.map(async (filter) => {
        const scope = await this.scopes.scope(withoutOptions(filters, filter), viewer)
        return this.optionRatings(scope, filter, ranks)
      }),
    )
  }

  async chipRatings(devices: OptionRatings): Promise<OptionRatings> {
    const socIds = new Map(
      (await this.catalog.devices()).map((device) => [device.id, device.soc?.id]),
    )
    return addUpRatings(devices, (deviceId) => socIds.get(deviceId))
  }

  /** How many options of each filter have reports when nothing is filtered. */
  async totals(
    input: z.output<typeof GetOptionTotalsSchema>,
    viewer: ListViewer,
  ): Promise<OptionTotals> {
    const [scope, ranks] = await Promise.all([
      this.scopes.scope(ReportFiltersSchema.parse(input), viewer),
      this.counts.rankByPerformanceId(),
    ])
    const [counted, memorySizes] = await Promise.all([
      Promise.all(
        TYPE_FILTERS[input.type].map(
          async (filter) =>
            [filter, (await this.optionRatings(scope, filter, ranks)).size] as const,
        ),
      ),
      scope.type === 'pc' ? this.counts.memorySizes(scope.where) : [],
    ])
    return { options: Object.fromEntries(counted), memorySizes }
  }

  async selected(filters: ReportFilters): Promise<z.output<typeof SelectedOptionsSchema>> {
    const hardware: Promise<[OptionFilter, SelectedOption[]]>[] =
      filters.type === 'handheld'
        ? [this.named('deviceIds', filters.deviceIds), this.named('socIds', filters.socIds)]
        : [
            this.named('gpuIds', filters.gpuIds),
            this.named('cpuIds', filters.cpuIds),
            this.named('os', filters.os),
          ]
    const [options, settings] = await Promise.all([
      Promise.all([
        ...hardware,
        this.named('systemIds', filters.systemIds),
        this.named('emulatorIds', filters.emulatorIds),
      ]),
      this.settings.selected(filters.type, filters.settings),
    ])
    return {
      options: Object.fromEntries(options.filter(([, chosen]) => chosen.length > 0)),
      settings,
    }
  }

  private async named(
    filter: OptionFilter,
    ids: string[],
  ): Promise<[OptionFilter, SelectedOption[]]> {
    if (ids.length === 0) return [filter, []]
    const options = await this.catalogOptions(filter, ids)
    const optionById = new Map(options.map((option) => [option.id, option]))
    return [
      filter,
      ids.flatMap((id) => {
        const option = optionById.get(id)
        return option ? [{ id, name: option.name, detail: option.detail }] : []
      }),
    ]
  }

  private async optionRatings(
    scope: ReportScope,
    filter: OptionFilter,
    ranks: ReadonlyMap<number, number>,
  ): Promise<OptionRatings> {
    const same = (key: string | null) => key ?? undefined
    switch (filter) {
      case 'emulatorIds':
        return ratingsPerOption(await this.counts.by('emulatorId', scope), ranks, same)
      case 'systemIds': {
        const [groups, systemIds] = await Promise.all([
          this.counts.by('gameId', scope),
          this.counts.systemIdsByGame(),
        ])
        return ratingsPerOption(groups, ranks, (gameId) => systemIds.get(gameId ?? ''))
      }
      case 'deviceIds':
        return ratingsPerOption(await this.deviceGroups(scope), ranks, same)
      case 'socIds':
        return this.chipRatings(ratingsPerOption(await this.deviceGroups(scope), ranks, same))
      case 'gpuIds':
        return scope.type === 'pc'
          ? ratingsPerOption(
              await this.counts.pcBy('gpuId', scope.where),
              ranks,
              (gpuId) => gpuId ?? INTEGRATED_GRAPHICS_ID,
            )
          : new Map()
      case 'cpuIds':
        return scope.type === 'pc'
          ? ratingsPerOption(await this.counts.pcBy('cpuId', scope.where), ranks, same)
          : new Map()
      case 'os':
        return scope.type === 'pc'
          ? ratingsPerOption(await this.counts.pcBy('os', scope.where), ranks, same)
          : new Map()
    }
  }

  private deviceGroups(scope: ReportScope): Promise<ReportGroup<string | null>[]> {
    return scope.type === 'handheld'
      ? this.counts.handheldBy('deviceId', scope.where)
      : Promise.resolve([])
  }

  private async catalogOptions(
    filter: OptionFilter,
    ids?: string[],
    type?: ListingType,
    showNsfw?: boolean,
  ): Promise<CatalogOption[]> {
    switch (filter) {
      case 'deviceIds':
        return (await this.catalog.devices(ids)).map((device) => ({
          id: device.id,
          name: brandedName(device),
          detail: device.soc?.name ?? null,
          group: device.brand.name,
        }))
      case 'socIds':
        return (await this.catalog.socs(ids)).map((soc) => ({
          id: soc.id,
          name: soc.name,
          detail: null,
          group: soc.manufacturer,
        }))
      case 'cpuIds':
        return (await this.catalog.cpus(ids)).map(toHardwareOption)
      case 'gpuIds': {
        const cards = await this.catalog.gpus(ids?.filter((id) => id !== INTEGRATED_GRAPHICS_ID))
        const integrated = {
          id: INTEGRATED_GRAPHICS_ID,
          name: graphicsLabel(null),
          detail: null,
          group: null,
        }
        const hasIntegrated = !ids || ids.includes(INTEGRATED_GRAPHICS_ID)
        return [...(hasIntegrated ? [integrated] : []), ...cards.map(toHardwareOption)]
      }
      case 'os':
        return Object.values(PcOs)
          .filter((os) => !ids || ids.includes(os))
          .map((os) => ({ id: os, name: PC_OS_LABELS[os], detail: null, group: null }))
      case 'systemIds':
        return (await this.catalog.systems(ids)).map((system) => ({
          ...system,
          detail: null,
          group: null,
        }))
      case 'emulatorIds':
        return (await this.catalog.emulators(ids, type, showNsfw)).map(
          ({ id, name, logo, systems }) => ({
            id,
            name,
            logo,
            detail:
              systems.length > 0 ? getSystemsLabel(systems.map((system) => system.name)) : null,
            group: null,
          }),
        )
    }
  }
}

function toHardwareOption(hardware: {
  id: string
  modelName: string
  brand: { name: string }
}): CatalogOption {
  return { id: hardware.id, name: brandedName(hardware), detail: null, group: hardware.brand.name }
}
