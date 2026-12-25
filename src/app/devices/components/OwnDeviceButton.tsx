'use client'

import { Check, Plus } from 'lucide-react'
import { Button } from '@/components/ui'
import { type MyDevice, useMyDevices } from '@/hooks/useMyDevices'

interface Props {
  device: MyDevice
}

export function OwnDeviceButton(props: Props) {
  const { device } = props
  const { devices, isPending, isSaving, save } = useMyDevices()
  const isOwn = devices.some((own) => own.id === device.id)

  if (isPending) return null

  function toggle() {
    const next = isOwn ? devices.filter((own) => own.id !== device.id) : [...devices, device]
    save(next).catch(() => undefined)
  }

  return (
    <Button
      variant="secondary"
      size="sm"
      icon={isOwn ? Check : Plus}
      aria-pressed={isOwn}
      isLoading={isSaving}
      onClick={toggle}
    >
      My device
    </Button>
  )
}
