import { ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { type RefObject } from 'react'
import { type HomeDevice } from '@/app/home/useHomeDevice'
import { Button } from '@/components/ui'
import { DeviceMenu } from '@/features/reports/browse/client/my-devices/DeviceMenu'
import { type MyDevice } from '@/hooks/useMyDevices'

/** Keeps the chip below the name visible while the menu is open. */
const CHIP_LINE_HEIGHT = 40

interface Props {
  device: HomeDevice
  ownDevices: MyDevice[]
  buttonRef: RefObject<HTMLButtonElement | null>
  onChoose: (deviceId: string) => void
  onEdit: () => void
}

export function HomeDeviceTitle(props: Props) {
  const { device } = props
  const lastSpace = device.name.lastIndexOf(' ') + 1

  return (
    <div className="flex flex-1 flex-col">
      <h1 className="text-hero text-balance wrap-anywhere">
        <DeviceMenu
          devices={props.ownDevices}
          value={device.id}
          onChange={props.onChoose}
          onEdit={props.onEdit}
          sideOffset={CHIP_LINE_HEIGHT}
          trigger={
            <button
              ref={props.buttonRef}
              type="button"
              className="cursor-pointer rounded-lg text-left text-balance transition-colors hover:text-accent"
            >
              {device.name.slice(0, lastSpace)}
              <span className="whitespace-nowrap">
                {device.name.slice(lastSpace)}
                <ChevronDown aria-hidden className="ml-[0.15em] inline size-[0.7em]" />
              </span>
            </button>
          }
        />
      </h1>
      <p className="mt-1 min-h-7 text-lg text-soft">{device.chip}</p>
      <div className="my-auto flex flex-wrap gap-3 pt-4.5">
        <Button asChild>
          <Link href={`/games?deviceIds=${device.id}`}>View games</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href={`/listings?deviceIds=${device.id}`}>View reports</Link>
        </Button>
      </div>
    </div>
  )
}
