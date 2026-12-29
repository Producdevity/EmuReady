import { Dialog } from '@/components/ui'
import { type MyDevice, type MyDevices } from '@/hooks/useMyDevices'
import { MyDevicesPicker } from './MyDevicesPicker'

interface Props {
  myDevices: MyDevices
  open: boolean
  onClose: (devices: MyDevice[]) => void
}

export function MyDevicesDialog(props: Props) {
  const { myDevices } = props

  return (
    <Dialog
      open={props.open}
      onOpenChange={(open) => {
        if (!open) props.onClose(myDevices.devices)
      }}
    >
      {props.open && <MyDevicesPicker myDevices={myDevices} />}
    </Dialog>
  )
}
