import { Toggle } from '@/components/ui'
import { formatCountLabel } from '@/utils/text'
import { type useMyGameDevices } from './useMyGameDevices'

interface Props {
  myDevices: ReturnType<typeof useMyGameDevices>
  isOn: boolean
  onToggle: () => void
}

export function MyDevicesFilter(props: Props) {
  const { myDevices } = props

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
