import { Check, Plus } from 'lucide-react'
import { Button, Skeleton } from '@/components/ui'
import { type MyDevice, useMyDevices } from '@/hooks/useMyDevices'

interface Props {
  device: MyDevice
}

export function OwnDeviceButton(props: Props) {
  const { device } = props
  const { devices, isPending, isSaving, save } = useMyDevices()
  const isOwn = devices.some((own) => own.id === device.id)

  if (isPending) return <Skeleton className="h-11.5 w-50 rounded-button" />

  function toggle() {
    const next = isOwn ? devices.filter((own) => own.id !== device.id) : [...devices, device]
    save(next, isOwn ? undefined : device.id).catch(() => undefined)
  }

  return (
    <Button
      variant={isOwn ? 'secondary' : 'primary'}
      icon={isOwn ? Check : Plus}
      aria-pressed={isOwn}
      isBusy={isSaving}
      onClick={toggle}
      className="w-50"
    >
      {isOwn ? 'Your device' : 'Set as your device'}
    </Button>
  )
}
