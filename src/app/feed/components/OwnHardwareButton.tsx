import { Check, Gamepad2, Plus } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui'

interface Props {
  isActive: boolean
  hasHardware: boolean
  onChange: (isActive: boolean) => void
}

export function OwnHardwareButton(props: Props) {
  if (!props.hasHardware && !props.isActive) {
    return (
      <Button asChild variant="secondary" icon={Plus}>
        <Link href="/profile?tab=devices">Add your device</Link>
      </Button>
    )
  }

  return (
    <Button
      variant="secondary"
      icon={props.isActive ? Check : Gamepad2}
      aria-pressed={props.isActive}
      onClick={() => props.onChange(!props.isActive)}
    >
      Your device and chip
    </Button>
  )
}
