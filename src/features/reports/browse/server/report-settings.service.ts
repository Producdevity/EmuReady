import { type z } from 'zod'
import {
  type GetSettingFieldsSchema,
  type GetSettingValuesSchema,
  type SelectedOptionsSchema,
  type SettingField,
  type SettingValue,
} from '@/features/reports/browse/shared/report-browse.schemas'
import {
  ReportFiltersSchema,
  type SettingFilter,
} from '@/features/reports/browse/shared/report-filters.schemas'
import { ratingsPerOption, totalOf } from '@/features/reports/server/rating-counts'
import { type ReportCountsRepository } from '@/features/reports/server/report-counts.repository'
import {
  ANONYMOUS_VIEWER,
  type ListViewer,
} from '@/features/reports/server/report-visibility.policy'
import { type ListingType } from '@/schemas/common'
import { type Prisma, CustomFieldType } from '@orm/client'
import { type SettingFieldRecord } from './persistence/report-settings.prisma'
import { type ReportScopesService } from './report-scopes.service'
import { type ReportSettingsRepository } from './report-settings.repository'
import { readAnswer } from './setting-answers'

const OTHER_CATEGORY = 'Other'

export class ReportSettingsService {
  constructor(
    private readonly settings: ReportSettingsRepository,
    private readonly scopes: ReportScopesService,
    private readonly counts: ReportCountsRepository,
  ) {}

  /** The settings of an emulator that reports answer, in the order of the emulator's form. */
  async fields({
    type,
    emulatorId,
  }: z.output<typeof GetSettingFieldsSchema>): Promise<SettingField[]> {
    const [fields, scope] = await Promise.all([
      this.settings.fieldsOfEmulator(emulatorId),
      this.scopes.scope(
        ReportFiltersSchema.parse({ type, emulatorIds: [emulatorId] }),
        ANONYMOUS_VIEWER,
      ),
    ])
    const answers = await this.settings.storedAnswers(
      scope,
      fields.map((field) => field.id),
    )
    return fields.flatMap((field) => {
      const values = mostUsedSpellings(
        field,
        answers.filter((answer) => answer.fieldId === field.id),
      )
      if (values.size === 0) return []
      return [
        {
          id: field.id,
          label: field.label,
          category: field.category?.name ?? OTHER_CATEGORY,
          isToggle: field.type === CustomFieldType.BOOLEAN,
          valueCount: values.size,
        },
      ]
    })
  }

  /** The answers to one setting with the reports each would show, most reports first. */
  async values(
    { filters, fieldId }: z.output<typeof GetSettingValuesSchema>,
    viewer: ListViewer,
  ): Promise<SettingValue[]> {
    const otherFilters = {
      ...filters,
      settings: filters.settings.filter((setting) => setting.fieldId !== fieldId),
    }
    const [[field], scope, ranks] = await Promise.all([
      this.settings.fieldsByIds([fieldId]),
      this.scopes.scope(otherFilters, viewer),
      this.counts.rankByPerformanceId(),
    ])
    if (!field) return []

    const answers = await this.settings.ratedAnswers(scope, fieldId)
    const labels = mostUsedSpellings(field, answers)
    const ratings = ratingsPerOption(
      answers.map(({ value, performanceId }) => ({ key: value, performanceId, count: 1 })),
      ranks,
      (value) => readAnswer(field, value)?.key,
    )
    const defaultKey = readAnswer(field, field.defaultValue)?.key
    return [...ratings]
      .map(([key, counts]) => ({
        key,
        label: labels.get(key) ?? key,
        isDefault: key === defaultKey,
        ratings: counts,
      }))
      .sort((a, b) => totalOf(b.ratings) - totalOf(a.ratings))
  }

  /** The names of the chosen settings; those of deleted settings and unused answers are left out. */
  async selected(
    type: ListingType,
    settings: SettingFilter[],
  ): Promise<z.output<typeof SelectedOptionsSchema>['settings']> {
    if (settings.length === 0) return []
    const fieldIds = settings.map((setting) => setting.fieldId)
    const [fields, answers] = await Promise.all([
      this.settings.fieldsByIds(fieldIds),
      this.settings.storedAnswers({ type, where: {} }, fieldIds),
    ])
    return settings.flatMap(({ fieldId, values }) => {
      const field = fields.find((candidate) => candidate.id === fieldId)
      if (!field) return []
      const labels = mostUsedSpellings(
        field,
        answers.filter((answer) => answer.fieldId === fieldId),
      )
      const known = values.flatMap((key) => {
        const label = labels.get(key)
        return label ? [{ key, label }] : []
      })
      return known.length > 0 ? [{ fieldId, label: field.label, values: known }] : []
    })
  }
}

/** One label per answer: the spelling most reports use. */
function mostUsedSpellings(
  field: SettingFieldRecord,
  answers: { value: Prisma.JsonValue; count?: number }[],
): Map<string, string> {
  const uses = new Map<string, Map<string, number>>()
  for (const { value, count = 1 } of answers) {
    const answer = readAnswer(field, value)
    if (!answer) continue
    const spellings = uses.get(answer.key) ?? new Map<string, number>()
    spellings.set(answer.label, (spellings.get(answer.label) ?? 0) + count)
    uses.set(answer.key, spellings)
  }
  return new Map(
    [...uses].map(([key, spellings]) => [
      key,
      [...spellings].reduce((best, spelling) => (spelling[1] > best[1] ? spelling : best))[0],
    ]),
  )
}
