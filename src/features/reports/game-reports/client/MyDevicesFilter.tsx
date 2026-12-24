import { Settings2 } from 'lucide-react'
import Link from 'next/link'
import { Button, Toggle } from '@/components/ui'
import { formatCountLabel } from '@/utils/text'
import { type useMyDevices } from './useMyDevices'

interface Props {
  myDevices: ReturnType<typeof useMyDevices>
  isOn: boolean
  onToggle: () => void
}

export function MyDevicesFilter(props: Props) {
  const { myDevices } = props

  if (!myDevices.isSignedIn || !myDevices.isLoaded) return null

  if (!myDevices.hasPreferences) {
    return (
      <Button asChild variant="link" size="sm" icon={Settings2} className="px-0">
        <Link href="/profile?tab=devices">Save your devices to filter by them</Link>
      </Button>
    )
  }

  if (myDevices.ids.length === 0) return null

  return (
    <Toggle
      label={
        <>
          My devices
          <span className="block text-sm font-normal text-soft">
            {formatCountLabel('report', myDevices.reportCount)}
          </span>
        </>
      }
      checked={props.isOn}
      onChange={props.onToggle}
      className="flex flex-row-reverse justify-between"
    />
  )
}
