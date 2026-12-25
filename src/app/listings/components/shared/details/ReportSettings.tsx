'use client'

import { isDefaultValue } from '@/app/listings/components/shared/utils/isDefaultValue'
import {
  type CompatibilityCustomFieldValue,
  CompatibilityReportCustomFieldValue,
} from '@/components/compatibility/custom-fields'
import { Button, Section } from '@/components/ui'
import storageKeys from '@/data/storageKeys'
import { useLocalStorage } from '@/hooks'
import { cn } from '@/lib/utils'
import { BooleanPreferenceSchema } from '@/schemas/preferences'
import { copyToClipboard } from '@/utils/copyToClipboard'
import { isCustomFieldValueEmpty } from '@/utils/custom-fields'
import { formatCustomFieldValue } from '@/utils/format-custom-field-value'
import { sortCustomFieldsByCategory } from '@/utils/sortCustomFields'
import { formatCountLabel } from '@/utils/text'
import { CustomFieldType } from '@orm'

interface Props {
  fieldValues: (CompatibilityCustomFieldValue & { id: string })[]
}

export function ReportSettings(props: Props) {
  const [prefersChanged, setPrefersChanged] = useLocalStorage(
    storageKeys.hideDefaultCustomFields,
    true,
    BooleanPreferenceSchema,
  )

  const settings = props.fieldValues.filter(({ value }) => !isCustomFieldValueEmpty(value))
  if (settings.length === 0) return null

  const changed = settings.filter((setting) => !isDefaultValue(setting))
  const canFilter = changed.length > 0 && changed.length < settings.length
  const isFiltered = canFilter && prefersChanged
  const groups = sortCustomFieldsByCategory(isFiltered ? changed : settings)

  function copySettings() {
    const text = groups
      .map((group) =>
        [
          group.categoryName,
          ...group.fields.map(
            (setting) =>
              `${setting.customFieldDefinition.label}: ${formatCustomFieldValue(setting)}`,
          ),
        ].join('\n'),
      )
      .join('\n\n')
    copyToClipboard(text, 'settings')
  }

  return (
    <Section
      title={
        isFiltered
          ? formatCountLabel('changed setting', changed.length)
          : `${canFilter ? 'All ' : ''}${formatCountLabel('setting', settings.length)}`
      }
      actions={
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" size="sm" onClick={copySettings}>
            Copy settings
          </Button>
          {canFilter && (
            <Button variant="secondary" size="sm" onClick={() => setPrefersChanged(!isFiltered)}>
              {isFiltered ? `Show all ${settings.length}` : 'Show changed only'}
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {groups.map((group) => (
          <div key={group.categoryId}>
            <h3 className="mb-2.5 font-semibold">{group.categoryName}</h3>
            <dl className="grid rounded-card bg-card-face py-1.5 shadow-raised sm:grid-cols-2">
              {group.fields.map((setting) => {
                const isMarked = canFilter && !isFiltered && !isDefaultValue(setting)
                const isLongText = setting.customFieldDefinition.type === CustomFieldType.TEXTAREA

                return (
                  <div
                    key={setting.id}
                    className={cn(
                      'px-5 py-2',
                      isLongText ? 'sm:col-span-2' : 'flex items-baseline justify-between gap-5',
                    )}
                  >
                    <dt className="text-soft">{setting.customFieldDefinition.label}</dt>
                    <dd
                      className={cn(
                        'min-w-0 font-semibold wrap-anywhere',
                        !isLongText && 'text-right',
                        isMarked && 'text-accent',
                      )}
                    >
                      <CompatibilityReportCustomFieldValue fieldValue={setting} />
                      {isMarked && <span className="sr-only"> (changed)</span>}
                    </dd>
                  </div>
                )
              })}
            </dl>
          </div>
        ))}
      </div>
    </Section>
  )
}
