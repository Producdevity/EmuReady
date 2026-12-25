import { formatCustomFieldValue } from '@/components/compatibility/custom-fields/formatCustomFieldValue'
import { type EmulatorSettings } from '@/features/reports/ratings/shared/report-ratings.schemas'
import { MIN_REPORTS_TO_JUDGE } from '@/features/reports/shared/good-ratings'
import { emulatorSettingsCache } from '@/server/utils/cache/instances'
import { isCustomFieldValueEmpty } from '@/utils/custom-fields'
import { type PrismaClient } from '@orm/client'
import { EmulatorSettingsRepository } from './emulator-settings.repository'
import { type ComparableField } from './persistence/report-ratings.prisma'

const SETTING_COUNT = 8

type Setting = EmulatorSettings['settings'][number]

export class EmulatorSettingsService {
  constructor(
    private readonly repository: Pick<
      EmulatorSettingsRepository,
      'fields' | 'countGoodReports' | 'countAnswers'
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
    const [fields, reportCount] = await Promise.all([
      this.repository.fields(emulatorId),
      this.repository.countGoodReports(emulatorId, showNsfw),
    ])
    if (fields.length === 0 || reportCount < MIN_REPORTS_TO_JUDGE) {
      return { reportCount, settings: [] }
    }

    const groups = await this.repository.countAnswers(
      emulatorId,
      fields.map((field) => field.id),
      showNsfw,
    )
    const groupsByField = Map.groupBy(groups, (group) => group.customFieldDefinitionId)
    const settings = fields.flatMap((field) => {
      const answers = (groupsByField.get(field.id) ?? []).map((group) => ({
        value: group.value,
        count: group._count._all,
      }))
      const setting = mostUsedValue(field, answers)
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
  const format = (value: unknown) => formatCustomFieldValue({ value, customFieldDefinition: field })
  const counts = new Map<string, number>()
  for (const { value, count } of answers) {
    if (isCustomFieldValueEmpty(value)) continue
    const text = format(value)
    counts.set(text, (counts.get(text) ?? 0) + count)
  }
  const [mostUsed] = [...counts].toSorted((a, b) => b[1] - a[1])
  if (!mostUsed) return null

  const [value, count] = mostUsed
  const total = [...counts.values()].reduce((sum, own) => sum + own, 0)
  const isDefault =
    !isCustomFieldValueEmpty(field.defaultValue) && value === format(field.defaultValue)
  if (isDefault || total < MIN_REPORTS_TO_JUDGE) return null
  return { id: field.id, label: field.label, value, count, total }
}

export function createEmulatorSettingsService(prisma: PrismaClient) {
  return new EmulatorSettingsService(new EmulatorSettingsRepository(prisma))
}
