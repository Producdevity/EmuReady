import { reportCountOf } from '@/components/catalog/good-share'
import { ResultsPanel } from '@/components/catalog/ResultsPanel'
import { ResultsSummary } from '@/components/catalog/ResultsSummary'
import { SegmentedControl } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'
import { formatCountLabel } from '@/utils/text'
import { type DeviceScope } from './useDevicePage'

interface Props {
  results: RouterOutput['hardwareResults']['device']
  scope: DeviceScope
  onScopeChange: (scope: DeviceScope) => void
  labels: ReadonlyMap<number, string>
}

export function DeviceResultsPanel(props: Props) {
  const { results, scope } = props
  const { own, sameChip, chip } = results
  const hasOwnReports = reportCountOf(own.ratings) > 0
  const isOfChip = scope === 'chip' && sameChip !== null

  return (
    <ResultsPanel
      control={
        sameChip && (
          <SegmentedControl
            label="Results from"
            options={[
              { value: 'device', label: 'This device', count: reportCountOf(own.ratings) },
              { value: 'chip', label: 'Same chip', count: reportCountOf(sameChip.ratings) },
            ]}
            value={scope}
            onChange={props.onScopeChange}
            className="w-full"
          />
        )
      }
    >
      <ResultsSummary
        ratings={isOfChip ? sameChip.ratings : own.ratings}
        title={
          isOfChip && chip
            ? `Most common rating on ${formatCountLabel('device', chip.deviceCount)}`
            : hasOwnReports
              ? undefined
              : 'On this device'
        }
        labels={props.labels}
        emptyText={
          <>
            <p className="text-section">No reports for this device</p>
            <p className="mt-1.5 text-soft">Add the first report for this device.</p>
          </>
        }
        emptyNote={
          sameChip
            ? `${formatCountLabel('report', reportCountOf(sameChip.ratings))} on the same chip`
            : undefined
        }
      />
    </ResultsPanel>
  )
}
