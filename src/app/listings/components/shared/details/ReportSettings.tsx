'use client'

import { Card, CopyButton, Section, SegmentedControl } from '@/components/ui'
import { isDetailField } from '@/constants/customFields'
import storageKeys from '@/data/storageKeys'
import { useLocalStorage } from '@/hooks'
import { BooleanPreferenceSchema } from '@/schemas/preferences'
import { isCustomFieldValueEmpty } from '@/utils/custom-fields'
import { formatCustomFieldValue, isDefaultValue } from '@/utils/format-custom-field-value'
import { sortCustomFieldsByCategory } from '@/utils/sortCustomFields'
import { formatCountLabel } from '@/utils/text'
import { type DetailedReport } from './report'
import { ReportSettingRows } from './ReportSettingRows'

interface Props {
  fieldValues: DetailedReport['customFieldValues']
}

export function ReportSettings(props: Props) {
  const [prefersChanged, setPrefersChanged] = useLocalStorage(
    storageKeys.hideDefaultCustomFields,
    true,
    BooleanPreferenceSchema,
  )

  const settings = props.fieldValues.filter(
    ({ value, customFieldDefinition }) =>
      !isDetailField(customFieldDefinition.name) && !isCustomFieldValueEmpty(value),
  )
  if (settings.length === 0) return null

  const changed = settings.filter((setting) => !isDefaultValue(setting))
  const defaultCount = settings.length - changed.length
  const isFiltered = defaultCount > 0 && prefersChanged
  const groups = sortCustomFieldsByCategory(settings)

  function getSettingsText() {
    return sortCustomFieldsByCategory(isFiltered && changed.length > 0 ? changed : settings)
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
  }

  return (
    <Section
      title="Settings"
      actions={
        defaultCount > 0 && (
          <SegmentedControl
            label="Settings shown"
            options={[
              { value: 'changed', label: 'Changed', count: changed.length },
              { value: 'all', label: 'All', count: settings.length },
            ]}
            value={isFiltered ? 'changed' : 'all'}
            onChange={(shown) => setPrefersChanged(shown === 'changed')}
          />
        )
      }
    >
      {isFiltered && changed.length === 0 ? (
        <Card>{`${settings.length === 1 ? 'The setting has its' : `All ${settings.length} settings have their`} default value.`}</Card>
      ) : isFiltered ? (
        <Card className="py-2 desk:py-2">
          <ReportSettingRows settings={changed} isWide={changed.length > 3} />
        </Card>
      ) : (
        <Card className="space-y-4">
          {groups.map((group) => (
            <div key={group.categoryId}>
              <h3 className="mb-1 font-semibold">{group.categoryName}</h3>
              <ReportSettingRows settings={group.fields} isMarked={defaultCount > 0} isWide />
            </div>
          ))}
        </Card>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
        {isFiltered && changed.length > 0 && (
          <p className="mr-auto pl-1 text-[0.9375rem] text-soft max-desk:basis-full">
            {`The other ${defaultCount === 1 ? 'setting has its' : `${formatCountLabel('setting', defaultCount)} have their`} default value.`}
          </p>
        )}
        <CopyButton
          label="Copy settings"
          doneLabel="Copied"
          getText={getSettingsText}
          className="min-w-37 max-desk:flex-1"
        />
      </div>
    </Section>
  )
}
