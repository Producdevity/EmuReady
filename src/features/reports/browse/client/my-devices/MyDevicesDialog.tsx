import { type RefObject } from 'react'
import { Dialog } from '@/components/ui'
import { type MyDevice, type MyDevices } from '@/hooks/useMyDevices'
import { MyDevicesPicker } from './MyDevicesPicker'

interface Props {
  myDevices: MyDevices
  open: boolean
  onClose: (devices: MyDevice[]) => void
  /** For an opener that is gone when the dialog closes. */
  returnFocusRef?: RefObject<HTMLElement | null>
}

export function MyDevicesDialog(props: Props) {
  const { myDevices, returnFocusRef } = props

  return (
    <Dialog
      open={props.open}
      onOpenChange={(open) => {
        if (!open) props.onClose(myDevices.devices)
      }}
    >
      {props.open && (
        <MyDevicesPicker
          myDevices={myDevices}
          onCloseAutoFocus={(event) => {
            if (!returnFocusRef?.current) return
            event.preventDefault()
            returnFocusRef.current.focus({ preventScroll: true })
          }}
        />
      )}
    </Dialog>
  )
}
