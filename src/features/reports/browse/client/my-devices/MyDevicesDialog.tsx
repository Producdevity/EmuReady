import { X } from 'lucide-react'
import { type RefObject } from 'react'
import {
  Button,
  Dialog,
  DialogClose,
  dialogCloseClassName,
  DialogDescription,
  DialogSurface,
  DialogTitle,
} from '@/components/ui'
import { dialogPanelClassName } from '@/components/ui/Dialog/dialog-classes'
import { PanelSkeleton } from '@/features/reports/browse/client/panels/PanelSkeleton'
import { type MyDevice, type MyDevices } from '@/hooks/useMyDevices'
import { cn } from '@/lib/utils'
import { MyDevicesError } from './MyDevicesError'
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

  function renderBody() {
    if (myDevices.loadError) return <MyDevicesError myDevices={myDevices} />
    if (myDevices.isPending) return <PanelSkeleton />
    return <MyDevicesPicker myDevices={myDevices} />
  }

  return (
    <Dialog
      open={props.open}
      onOpenChange={(open) => {
        if (!open) props.onClose(myDevices.devices)
      }}
    >
      {props.open && (
        <DialogSurface
          onCloseAutoFocus={(event) => {
            if (!returnFocusRef?.current) return
            event.preventDefault()
            returnFocusRef.current.focus({ preventScroll: true })
          }}
          className={cn(dialogPanelClassName, 'flex h-190 max-w-155 flex-col overflow-hidden')}
        >
          <header className="shrink-0 px-4 pt-4 pb-3.5">
            <div className="flex items-center justify-between gap-3">
              <DialogTitle>Your devices</DialogTitle>
              <DialogClose aria-label="Close" className={dialogCloseClassName}>
                <X aria-hidden />
              </DialogClose>
            </div>
            <DialogDescription>
              {myDevices.isSignedIn
                ? 'Saved in your account.'
                : 'Saved in this browser. Sign in to use them on other devices.'}
            </DialogDescription>
          </header>
          <div className="flex min-h-0 flex-1 flex-col">{renderBody()}</div>
          <footer className="shrink-0 border-t px-4 py-3.5">
            <DialogClose asChild>
              <Button isFullWidth>Done</Button>
            </DialogClose>
          </footer>
        </DialogSurface>
      )}
    </Dialog>
  )
}
