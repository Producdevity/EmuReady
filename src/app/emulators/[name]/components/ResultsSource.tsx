import { ResultsFromControl } from '@/components/catalog/ResultsFromControl'
import { type ResultsFrom } from '@/components/catalog/useResultsFrom'

interface Props {
  hasOwnReports: boolean
  resultsFrom: ResultsFrom
}

export function ResultsSource(props: Props) {
  const { ownDevice } = props.resultsFrom

  if (ownDevice && !props.hasOwnReports) {
    return <p>{`No reports on ${ownDevice.name}. Results from all devices.`}</p>
  }
  if (ownDevice) {
    return <ResultsFromControl results={props.resultsFrom} isPending={false} className="w-full" />
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="font-semibold">Results from all devices</p>
      <ResultsFromControl results={props.resultsFrom} isPending={false} />
    </div>
  )
}
