import { ResultsFromControl } from '@/components/catalog/ResultsFromControl'
import { type ResultsFrom } from '@/components/catalog/useResultsFrom'

interface Props {
  /** Whether the emulator has reports on the device of the reader. */
  hasOwnReports: boolean
  resultsFrom: ResultsFrom
}

/** Chooses between the device of the reader and all devices, when both have reports. */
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
