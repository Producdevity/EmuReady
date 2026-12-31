import { ResultsFromControl } from '@/components/catalog/ResultsFromControl'
import { type ResultsFrom } from '@/components/catalog/useResultsFrom'

interface Props {
  hasOwnReports: boolean
  resultsFrom: ResultsFrom
}

export function ResultsSource(props: Props) {
  const { ownDevice, device } = props.resultsFrom

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <ResultsFromControl results={props.resultsFrom} isPending={false} className="max-sm:w-full" />
      {!ownDevice && <p className="text-soft">Results from all devices</p>}
      {device && !props.hasOwnReports && (
        <p className="text-soft">{`No reports on ${device.name}. Results from all devices.`}</p>
      )}
    </div>
  )
}
