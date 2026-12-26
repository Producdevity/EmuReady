import { DRIVER_VERSION_FIELD_NAME, EMULATOR_VERSION_FIELD_NAME } from '@/constants/customFields'
import {
  type GameAnswer,
  type GameAnswerInput,
} from '@/features/reports/game-reports/shared/game-answer.schemas'
import { sumRatings } from '@/features/reports/server/rating-counts'
import { type ReportCountsRepository } from '@/features/reports/server/report-counts.repository'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { findVerdict } from '@/features/reports/shared/find-verdict'
import { findBest, type RatingShare, WORST_GOOD_RANK } from '@/features/reports/shared/good-ratings'
import { newestDate } from '@/features/reports/shared/newest-date'
import { type HardwareScope } from '@/features/reports/shared/rated-hardware.schemas'
import { type ReportBlockGuard } from '@/features/reports/shared/report-blocks'
import { ResourceError } from '@/lib/errors'
import { gameAnswerCache } from '@/server/utils/cache/instances'
import { isCustomFieldValueEmpty } from '@/utils/custom-fields'
import { formatCustomFieldValue, isDefaultValue } from '@/utils/format-custom-field-value'
import { brandedName } from '@/utils/hardware-label'
import { sortCustomFieldsByCategory } from '@/utils/sortCustomFields'
import { CustomFieldType, type PrismaClient } from '@orm/client'
import { type AnswerTally, type GameAnswerRepository } from './game-answer.repository'
import { type AnswerScope } from './persistence/game-answer.prisma'

const SETTING_COUNT = 3
const VERSION_FIELDS: string[] = [EMULATOR_VERSION_FIELD_NAME, DRIVER_VERSION_FIELD_NAME]
const LONG_ANSWER_TYPES: CustomFieldType[] = [CustomFieldType.TEXTAREA, CustomFieldType.URL]

type Scale = Awaited<ReturnType<ReportCountsRepository['ratingScale']>>[number]
type BestReport = NonNullable<
  Awaited<ReturnType<GameAnswerRepository['bestHandheldReport' | 'bestPcReport']>>
>

interface ScopedTallies {
  scope: HardwareScope
  hardware: Pick<AnswerScope, 'deviceId' | 'chipId'>
  tallies: AnswerTally[]
}

export type GameAnswerServiceFactory = (prisma: PrismaClient) => GameAnswerService

export class GameAnswerService {
  constructor(
    private readonly repository: GameAnswerRepository,
    private readonly counts: Pick<ReportCountsRepository, 'ratingScale'>,
    private readonly blocks: Pick<ReportBlockGuard, 'hiddenUserIds'>,
  ) {}

  /** Everyone gets the same answer, except viewers who blocked someone. */
  async answer(input: GameAnswerInput, viewer: ListViewer): Promise<GameAnswer | null> {
    const showNsfw = viewer.showNsfw === true
    const hiddenUserIds = await this.blocks.hiddenUserIds(viewer.id)
    if (hiddenUserIds.length > 0) return this.read(input, { showNsfw, hiddenUserIds })

    const key = [input.type, input.gameId, input.deviceId, showNsfw].join(':')
    const cached = gameAnswerCache.get(key)
    if (cached) return cached.answer

    const answer = await this.read(input, { showNsfw, hiddenUserIds })
    gameAnswerCache.set(key, { answer })
    return answer
  }

  private async read(
    input: GameAnswerInput,
    audience: Pick<AnswerScope, 'showNsfw' | 'hiddenUserIds'>,
  ): Promise<GameAnswer | null> {
    const game = { gameId: input.gameId, ...audience }
    const [tallies, scales, device] = await Promise.all([
      input.type === 'pc' ? this.repository.pcTallies(game) : this.repository.handheldTallies(game),
      this.counts.ratingScale(),
      input.deviceId ? this.repository.device(input.deviceId) : null,
    ])
    if (input.deviceId && !device) return ResourceError.device.notFound()

    const scopes = await this.scopes(tallies, device)
    const [narrowest] = scopes
    const verdict = verdictOf(narrowest?.tallies ?? [], scales)
    const allDevices = verdictOf(tallies, scales)
    if (!narrowest || !verdict || !allDevices) return null

    const pick = pickEmulator(scopes, scales)
    const emulatorScope = { ...game, ...pick.hardware, emulatorId: pick.id }
    const [emulator, report] = await Promise.all([
      this.repository.emulator(pick.id),
      input.type === 'pc'
        ? this.repository.bestPcReport(emulatorScope)
        : this.repository.bestHandheldReport(emulatorScope),
    ])

    return {
      device: device && {
        id: device.id,
        name: brandedName(device),
        chip: device.soc?.name ?? null,
      },
      scope: narrowest.scope,
      verdict,
      allDevices,
      emulator: {
        ...emulator,
        good: pick.good,
        total: pick.total,
        scope: pick.scope,
        isBest: pick.isBest,
      },
      report: report && {
        id: report.id,
        authorName: report.author?.name ?? null,
        hardware: report.hardware,
        rating: report.performance,
        settings: notableSettings(report),
      },
    }
  }

  /** The scopes with reports, narrowest first. */
  private async scopes(
    tallies: AnswerTally[],
    device: Awaited<ReturnType<GameAnswerRepository['device']>>,
  ): Promise<ScopedTallies[]> {
    const everyDevice: ScopedTallies = { scope: 'all', hardware: {}, tallies }
    const scopes = [everyDevice]
    if (device) {
      if (device.soc) {
        const chipDeviceIds = new Set(await this.repository.deviceIdsWithChip(device.soc.id))
        scopes.unshift({
          scope: 'chip',
          hardware: { chipId: device.soc.id },
          tallies: tallies.filter(({ deviceId }) => deviceId && chipDeviceIds.has(deviceId)),
        })
      }
      scopes.unshift({
        scope: 'device',
        hardware: { deviceId: device.id },
        tallies: tallies.filter(({ deviceId }) => deviceId === device.id),
      })
    }
    return scopes.filter((scope) => scope.tallies.length > 0)
  }
}

function verdictOf(tallies: AnswerTally[], scales: Scale[]): GameAnswer['verdict'] | null {
  const verdict = findVerdict(tallies, scales)
  return (
    verdict && {
      ...verdict,
      total: countReports(tallies),
      ratings: sumRatings(tallies, new Map(scales.map((scale) => [scale.id, scale.rank]))),
      newestAt: newestDate(tallies.map((tally) => tally.newestAt)),
    }
  )
}

/** The best emulator of the narrowest scope that has one, else the most reported one. */
function pickEmulator(scopes: ScopedTallies[], scales: Scale[]) {
  const rated = scopes.map(({ tallies, ...scope }) => ({
    ...scope,
    emulators: emulatorShares(tallies, scales),
  }))
  for (const { emulators, ...scope } of rated) {
    const best = findBest(emulators)
    if (best) return { ...scope, ...best, isBest: true }
  }
  const { emulators, ...scope } = rated[0]
  const [mostReported] = emulators.toSorted((a, b) => b.total - a.total || b.good - a.good)
  return { ...scope, ...mostReported, isBest: false }
}

function emulatorShares(tallies: AnswerTally[], scales: Scale[]): (RatingShare & { id: string })[] {
  const goodIds = new Set(
    scales.filter((scale) => scale.rank <= WORST_GOOD_RANK).map((scale) => scale.id),
  )
  return [...Map.groupBy(tallies, (tally) => tally.emulatorId)].map(([id, own]) => ({
    id,
    good: countReports(own.filter((tally) => goodIds.has(tally.performanceId))),
    total: countReports(own),
  }))
}

function countReports(tallies: AnswerTally[]): number {
  return tallies.reduce((total, tally) => total + tally.count, 0)
}

/** The versions, then what the author changed from the default. */
function notableSettings(report: BestReport) {
  const settings = sortCustomFieldsByCategory(report.customFieldValues)
    .flatMap((group) => group.fields)
    .filter((setting) => !isCustomFieldValueEmpty(setting.value))
  const isVersion = (setting: (typeof settings)[number]) =>
    VERSION_FIELDS.includes(setting.customFieldDefinition.name)
  const isShort = (setting: (typeof settings)[number]) =>
    !LONG_ANSWER_TYPES.includes(setting.customFieldDefinition.type)

  return [
    ...settings.filter(isVersion),
    ...settings.filter(
      (setting) => !isVersion(setting) && isShort(setting) && !isDefaultValue(setting),
    ),
  ]
    .slice(0, SETTING_COUNT)
    .map((setting) => ({
      label: setting.customFieldDefinition.label,
      value: formatCustomFieldValue(setting),
    }))
}
