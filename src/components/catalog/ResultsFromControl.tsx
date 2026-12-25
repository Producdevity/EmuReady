import { Gamepad2 } from 'lucide-react'
import { useState } from 'react'
import { Button, SegmentedControl, Skeleton } from '@/components/ui'
import { MyDevicesDialog } from '@/features/reports/browse/client/my-devices/MyDevicesDialog'
import { cn } from '@/lib/utils'
import { type ResultsFrom } from './useResultsFrom'

/** A longer name does not fit next to "All devices" on a phone. */
const LONGEST_DEVICE_NAME = 22

interface Props {
  results: ResultsFrom
  isPending: boolean
  className?: string
}

export function ResultsFromControl(props: Props) {
  const { ownDevice, device, myDevices, setIsAllDevices } = props.results
  const [isChoosing, setIsChoosing] = useState(false)

  return (
    <>
      {props.isPending ? (
        <Skeleton className={cn('h-11.5 w-64 rounded-track', props.className)} />
      ) : ownDevice ? (
        <SegmentedControl
          label="Results from"
          options={[
            {
              value: 'device',
              label: ownDevice.name.length > LONGEST_DEVICE_NAME ? 'My device' : ownDevice.name,
            },
            { value: 'all', label: 'All devices' },
          ]}
          value={device ? 'device' : 'all'}
          onChange={(value) => setIsAllDevices(value === 'all')}
          className={props.className}
        />
      ) : (
        <Button
          variant="secondary"
          icon={Gamepad2}
          onClick={() => setIsChoosing(true)}
          className={props.className}
        >
          Choose device
        </Button>
      )}
      <MyDevicesDialog
        myDevices={myDevices}
        open={isChoosing}
        onClose={() => setIsChoosing(false)}
      />
    </>
  )
}
