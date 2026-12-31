import { Skeleton } from '@/components/ui'
import { DeviceButton } from '@/features/reports/browse/client/my-devices/DeviceButton'
import { ALL_DEVICES } from '@/features/reports/browse/client/my-devices/DeviceMenu'
import { cn } from '@/lib/utils'
import { type ResultsFrom } from './useResultsFrom'

interface Props {
  results: ResultsFrom
  isPending: boolean
  align?: 'start' | 'end'
  className?: string
}

export function ResultsFromControl(props: Props) {
  const { device, myDevices, setIsAllDevices } = props.results

  if (props.isPending) {
    return <Skeleton className={cn('h-11.5 w-56 rounded-button', props.className)} />
  }

  return (
    <DeviceButton
      myDevices={myDevices}
      value={device?.id ?? ALL_DEVICES.value}
      onChange={(value) => {
        const isAll = value === ALL_DEVICES.value
        if (!isAll) myDevices.chooseDevice(value)
        setIsAllDevices(isAll)
      }}
      hasAllDevices
      align={props.align}
      className={props.className}
    />
  )
}
