'use client'

import { Gamepad2 } from 'lucide-react'
import { useHomeDevice } from '@/app/home/useHomeDevice'
import { Autocomplete } from '@/components/ui'
import {
  toDeviceOption,
  useDeviceOptions,
} from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { RatingAnswer } from '@/features/reports/ratings/client/RatingAnswer'
import { RatingOverview } from '@/features/reports/ratings/client/RatingOverview'
import { useReportRatings } from '@/features/reports/ratings/client/useReportRatings'

export function HomeDevice() {
  const { device, isOwnDevice, isPending, choose } = useHomeDevice()
  const deviceOptions = useDeviceOptions()
  const ratings = useReportRatings({ deviceId: device?.id }, !isPending)

  return (
    <section
      aria-label="Handheld Reports by device"
      className="rounded-card bg-well p-4.5 shadow-sunken-deep desk:p-7"
    >
      <Autocomplete
        label={isOwnDevice ? 'My device' : 'Device'}
        placeholder={isPending ? 'Loading...' : 'All devices'}
        searchPlaceholder="Search devices..."
        leftIcon={<Gamepad2 className="size-5" />}
        options={deviceOptions}
        value={device?.id ?? null}
        selectedOption={device && toDeviceOption(device)}
        onChange={choose}
      />
      <RatingOverview ratings={ratings} rows={9} dotsPerRow={3} className="mt-6" />
      <RatingAnswer
        ratings={ratings}
        emptyText={device ? 'No reports for this device yet.' : 'No Handheld Reports yet.'}
        className="mt-5"
      />
    </section>
  )
}
