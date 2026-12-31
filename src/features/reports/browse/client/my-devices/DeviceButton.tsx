import { ChevronDown, Gamepad2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui'
import { type MyDevices } from '@/hooks/useMyDevices'
import { cn } from '@/lib/utils'
import { ALL_DEVICES, DeviceMenu } from './DeviceMenu'
import { MyDevicesDialog } from './MyDevicesDialog'

interface Props {
  myDevices: MyDevices
  value: string | undefined
  /** The name of `value`, needed when it is not an own device. */
  name?: string
  onChange: (value: string) => void
  hasAllDevices?: boolean
  align?: 'start' | 'end'
  className?: string
}

export function DeviceButton(props: Props) {
  const { myDevices, value } = props
  const { devices } = myDevices
  const [isEditing, setIsEditing] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const name =
    value === ALL_DEVICES.value
      ? devices.length > 0
        ? ALL_DEVICES.label
        : undefined
      : (devices.find((device) => device.id === value)?.name ?? props.name)

  return (
    <>
      <DeviceMenu
        devices={devices}
        value={value}
        onChange={props.onChange}
        hasAllDevices={props.hasAllDevices}
        onEdit={() => setIsEditing(true)}
        align={props.align}
        trigger={
          <Button
            ref={buttonRef}
            variant="secondary"
            icon={Gamepad2}
            aria-label={name && `Results from ${name}`}
            className={cn('h-auto min-h-11.5 max-w-full py-2', props.className)}
          >
            <span className="min-w-0 text-left leading-tight whitespace-normal wrap-anywhere">
              {name ?? (myDevices.loadError ? 'Your devices' : 'Choose your device')}
            </span>
            {devices.length > 0 && <ChevronDown aria-hidden className="size-4.5" />}
          </Button>
        }
      />
      <MyDevicesDialog
        myDevices={myDevices}
        open={isEditing}
        onClose={() => setIsEditing(false)}
        returnFocusRef={buttonRef}
      />
    </>
  )
}
