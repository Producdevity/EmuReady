import { useState } from 'react'
import { type UserProfile } from '@/app/users/[id]/user-profile'
import { Button } from '@/components/ui'

const SHOWN_COUNT = 8

interface Props {
  devices: UserProfile['filterOptions']['devices']
  deviceId: string | undefined
  onChange: (deviceId: string) => void
}

export function DeviceFilter(props: Props) {
  const { devices, deviceId } = props
  const [isShowingAll, setIsShowingAll] = useState(false)
  const shown = devices.filter(
    (device, index) => isShowingAll || index < SHOWN_COUNT || device.id === deviceId,
  )

  return (
    <fieldset
      aria-label="Device"
      className="-mx-(--page-side) flex min-w-0 scrollbar-hide gap-2.5 overflow-x-auto px-(--page-side) py-3 desk:mx-0 desk:flex-wrap desk:overflow-visible desk:px-0"
    >
      <Button
        variant="secondary"
        size="sm"
        aria-pressed={!deviceId}
        onClick={() => props.onChange('')}
      >
        All devices
      </Button>
      {shown.map((device) => (
        <Button
          key={device.id}
          variant="secondary"
          size="sm"
          aria-pressed={device.id === deviceId}
          onClick={() => props.onChange(device.id)}
        >
          {device.label}{' '}
          <span className="font-medium text-soft tabular-nums">
            {device.count.toLocaleString('en')}
          </span>
        </Button>
      ))}
      {devices.length > SHOWN_COUNT && (
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={isShowingAll}
          onClick={() => setIsShowingAll(!isShowingAll)}
          className="text-accent"
        >
          {isShowingAll ? 'Show fewer' : `Show all ${devices.length}`}
        </Button>
      )}
    </fieldset>
  )
}
