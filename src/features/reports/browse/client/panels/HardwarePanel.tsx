import { useState } from 'react'
import { SegmentedTabs } from '@/components/ui'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import { chosenIds } from '@/features/reports/browse/shared/filter-edits'
import { OptionPanel } from './OptionPanel'

const TABS = [
  { id: 'deviceIds', label: 'Devices' },
  { id: 'socIds', label: 'Chips' },
] as const

type HardwareTab = (typeof TABS)[number]['id']

interface Props {
  controls: ReportFilterControls
  onClose: () => void
}

export function HardwarePanel(props: Props) {
  const { filters } = props.controls
  const [tab, setTab] = useState<HardwareTab>(() =>
    chosenIds(filters, 'socIds').length > 0 && chosenIds(filters, 'deviceIds').length === 0
      ? 'socIds'
      : 'deviceIds',
  )

  return (
    <OptionPanel
      controls={props.controls}
      filter={tab}
      title="Device or chip"
      tabs={
        <SegmentedTabs tabs={TABS} activeTab={tab} onTabChange={setTab} className="grid w-full" />
      }
      onClose={props.onClose}
    />
  )
}
