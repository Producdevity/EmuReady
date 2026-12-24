import { useState } from 'react'
import { countText } from '@/features/reports/browse/client/filters/filter-text'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import { type SettingField } from '@/features/reports/browse/shared/report-browse.schemas'
import { api } from '@/lib/api'
import { normalizeString } from '@/utils/text'
import { panelHeadingClassName } from './panel-classes'
import { PanelError } from './PanelError'
import { PanelFrame } from './PanelFrame'
import { PanelSearch } from './PanelSearch'
import { PanelSkeleton } from './PanelSkeleton'
import { SettingFieldRow } from './SettingFieldRow'
import { SettingValuesPanel } from './SettingValuesPanel'

interface Props {
  controls: ReportFilterControls
  emulator: { id: string; name: string }
  onClose: () => void
}

export function SettingsPanel(props: Props) {
  const { controls, emulator } = props
  const title = `${emulator.name} settings`
  const [search, setSearch] = useState('')
  const [openField, setOpenField] = useState<SettingField | null>(null)
  const fieldsQuery = api.reportBrowse.settingFields.useQuery({
    type: controls.type,
    emulatorId: emulator.id,
  })

  if (openField) {
    return (
      <SettingValuesPanel
        controls={controls}
        field={openField}
        backLabel={`All ${title}`}
        onBack={() => setOpenField(null)}
        onClose={props.onClose}
      />
    )
  }

  const fields = fieldsQuery.data ?? []
  const word = normalizeString(search.trim())
  const found = fields.filter((field) => normalizeString(field.label).includes(word))

  function renderBody() {
    if (fieldsQuery.isError && !fieldsQuery.data) {
      return <PanelError subject="Settings" onRetry={() => void fieldsQuery.refetch()} />
    }
    if (!fieldsQuery.data) return <PanelSkeleton />
    if (fields.length === 0) {
      return (
        <p className="px-4 py-2 text-soft desk:px-5">{`No reports for ${emulator.name} have settings.`}</p>
      )
    }
    if (found.length === 0) {
      return (
        <p className="px-4 py-2 text-soft desk:px-5">{`No settings found for “${search.trim()}”.`}</p>
      )
    }
    return [...Map.groupBy(found, (field) => field.category)].map(([category, categoryFields]) => (
      <section key={category} aria-label={category}>
        <h3 className={panelHeadingClassName}>{category}</h3>
        <ul className="inset-lines">
          {categoryFields.map((field) => (
            <SettingFieldRow
              key={field.id}
              field={field}
              chosen={getChosenLabels(field)}
              onOpen={() => setOpenField(field)}
            />
          ))}
        </ul>
      </section>
    ))
  }

  function getChosenLabels(field: SettingField) {
    const keys = controls.filters.settings.find(({ fieldId }) => fieldId === field.id)?.values ?? []
    const named = controls.names.selected?.settings.find(({ fieldId }) => fieldId === field.id)
    return named?.values.filter(({ key }) => keys.includes(key)).map(({ label }) => label) ?? []
  }

  return (
    <PanelFrame
      title={title}
      onClose={props.onClose}
      controls={
        fields.length > 0 && (
          <PanelSearch
            label={`Search ${countText('setting', fields.length)}`}
            value={search}
            onChange={setSearch}
          />
        )
      }
    >
      {renderBody()}
    </PanelFrame>
  )
}
