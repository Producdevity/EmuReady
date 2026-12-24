import { formatCustomFieldValue } from '@/components/compatibility/custom-fields/formatCustomFieldValue'
import { settingKey } from '@/features/reports/browse/shared/setting-key'
import { isCustomFieldValueEmpty } from '@/utils/custom-fields'
import { type SettingFieldRecord } from './persistence/report-settings.prisma'

export interface SettingAnswer {
  key: string
  label: string
}

/** Null when the answer says nothing, such as an empty text. */
export function readAnswer(field: SettingFieldRecord, value: unknown): SettingAnswer | null {
  if (isCustomFieldValueEmpty(value)) return null
  const label = formatCustomFieldValue({ value, customFieldDefinition: field })
  const key = settingKey(label)
  return key ? { key, label } : null
}
