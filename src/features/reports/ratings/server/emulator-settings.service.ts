import { type EmulatorSettings } from '@/features/reports/ratings/shared/report-ratings.schemas'
import { type ReportScope } from '@/features/reports/server/report-counts.repository'
import { MIN_REPORTS_TO_JUDGE } from '@/features/reports/shared/good-ratings'
import { emulatorSettingsCache } from '@/server/utils/cache/instances'
import { isCustomFieldValueEmpty } from '@/utils/custom-fields'
import { formatCustomFieldValue, formatDefaultValue } from '@/utils/format-custom-field-value'
import { type PrismaClient } from '@orm/client'
import { EmulatorSettingsRepository } from './emulator-settings.repository'
import {
  type ComparableField,
  GOOD_RATING_WHERE,
  ratedReportsWhere,
  ratedPcReportsWhere,
} from './persistence/report-ratings.prisma'

const SETTING_COUNT = 8

type Setting = EmulatorSettings['settings'][number]

class EmulatorSettingsService {
  constructor(
    private readonly repository: Pick<
      EmulatorSettingsRepository,
      'fields' | 'countGoodReports' | 'storedAnswers'
    >,
  ) {}

  /** The settings that most good reports changed from the default, with the value they use. */
  async mostUsed(emulatorId: string, showNsfw: boolean): Promise<EmulatorSettings> {
    const key = [emulatorId, showNsfw].join(':')
    const cached = emulatorSettingsCache.get(key)
    if (cached) return cached

    const settings = await this.read(emulatorId, showNsfw)
    emulatorSettingsCache.set(key, settings)
    return settings
  }

  private async read(emulatorId: string, showNsfw: boolean): Promise<EmulatorSettings> {
    const reports: ReportScope[] = [
      {
        type: 'handheld',
        where: {
          AND: [ratedReportsWhere({ emulatorIds: [emulatorId] }, showNsfw), GOOD_RATING_WHERE],
        },
      },
      {
        type: 'pc',
        where: { AND: [ratedPcReportsWhere(emulatorId, showNsfw), GOOD_RATING_WHERE] },
      },
    ]
    const [fields, counts] = await Promise.all([
      this.repository.fields(emulatorId),
      Promise.all(reports.map((scope) => this.repository.countGoodReports(scope))),
    ])
    const reportCount = counts.reduce((sum, n) => sum + n, 0)
    if (fields.length === 0 || reportCount < MIN_REPORTS_TO_JUDGE) {
      return { reportCount, settings: [] }
    }

    const ids = fields.map((field) => field.id)
    const groups = await Promise.all(
      reports.map((scope) => this.repository.storedAnswers(scope, ids)),
    )
    const groupsByField = Map.groupBy(groups.flat(), (group) => group.fieldId)
    const settings = fields.flatMap((field) => {
      const setting = mostUsedValue(field, groupsByField.get(field.id) ?? [])
      return setting ? [setting] : []
    })

    return {
      reportCount,
      settings: settings
        .toSorted((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'en'))
        .slice(0, SETTING_COUNT),
    }
  }
}

function mostUsedValue(
  field: ComparableField,
  answers: { value: unknown; count: number }[],
): Setting | null {
  const counts = new Map<string, number>()
  for (const { value, count } of answers) {
    if (isCustomFieldValueEmpty(value)) continue
    const text = formatCustomFieldValue({ value, customFieldDefinition: field })
    counts.set(text, (counts.get(text) ?? 0) + count)
  }
  const [mostUsed] = [...counts].toSorted((a, b) => b[1] - a[1])
  if (!mostUsed) return null

  const [value, count] = mostUsed
  const total = [...counts.values()].reduce((sum, own) => sum + own, 0)
  if (value === formatDefaultValue(field) || total < MIN_REPORTS_TO_JUDGE) return null
  return { id: field.id, label: field.label, value, count, total }
}

export function createEmulatorSettingsService(prisma: PrismaClient) {
  return new EmulatorSettingsService(new EmulatorSettingsRepository(prisma))
}
