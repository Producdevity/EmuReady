import { keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { RATING_COUNT } from '@/data/ratings'
import { countText } from '@/features/reports/browse/client/filters/filter-text'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import { withSetting } from '@/features/reports/browse/shared/filter-edits'
import { type SettingField } from '@/features/reports/browse/shared/report-browse.schemas'
import { api } from '@/lib/api'
import { normalizeString } from '@/utils/text'
import { OptionColumnHeader } from './OptionColumnHeader'
import { OptionRow } from './OptionRow'
import { PanelBackButton } from './PanelBackButton'
import { PanelError } from './PanelError'
import { PanelFrame } from './PanelFrame'
import { PanelSearch } from './PanelSearch'
import { PanelSkeleton } from './PanelSkeleton'

const SEARCH_FROM = 5

interface Props {
  controls: ReportFilterControls
  field: SettingField
  backLabel: string
  onBack: () => void
  onClose: () => void
}

export function SettingValuesPanel(props: Props) {
  const { controls, field } = props
  const { filters, applied } = controls
  const [search, setSearch] = useState('')
  const chosen = filters.settings.find(({ fieldId }) => fieldId === field.id)?.values ?? []
  const valuesQuery = api.reportBrowse.settingValues.useQuery(
    {
      filters: { ...withSetting(applied, field.id, []), minRating: RATING_COUNT },
      fieldId: field.id,
    },
    { enabled: controls.isReady, placeholderData: keepPreviousData },
  )
  const values = valuesQuery.data ?? []
  const word = normalizeString(search.trim())
  const found = values.filter((value) => normalizeString(value.label).includes(word))

  function toggle(key: string) {
    const keys = chosen.includes(key) ? chosen.filter((item) => item !== key) : [...chosen, key]
    controls.change(withSetting(filters, field.id, keys), {
      name: 'emulator_settings',
      labels: values
        .filter((value) => keys.includes(value.key))
        .map((value) => `${field.label}: ${value.label}`),
    })
  }

  function renderBody() {
    if (valuesQuery.isError && !valuesQuery.data) {
      return <PanelError subject="Values" onRetry={() => void valuesQuery.refetch()} />
    }
    if (!valuesQuery.data) return <PanelSkeleton />
    if (found.length === 0) {
      return (
        <p className="px-4 py-2 text-soft desk:px-5">
          {values.length === 0
            ? 'No reports with these filters have a value.'
            : `No values found for “${search.trim()}”.`}
        </p>
      )
    }
    return (
      <>
        <OptionColumnHeader title={`${countText('value', found.length)} with reports`} />
        <ul>
          {found.map((value) => (
            <OptionRow
              key={value.key}
              name={value.label}
              detail={value.isDefault ? 'Default' : null}
              ratings={value.ratings}
              minRating={filters.minRating}
              isSelected={chosen.includes(value.key)}
              onToggle={() => toggle(value.key)}
            />
          ))}
        </ul>
      </>
    )
  }

  return (
    <PanelFrame
      title={field.label}
      onClose={props.onClose}
      controls={
        values.length > SEARCH_FROM && (
          <PanelSearch
            label={`Search ${countText('value', values.length)}`}
            value={search}
            onChange={setSearch}
          />
        )
      }
    >
      <PanelBackButton label={props.backLabel} onClick={props.onBack} />
      {renderBody()}
    </PanelFrame>
  )
}
