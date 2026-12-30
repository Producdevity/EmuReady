import { LoadError } from '@/components/ui'
import { type MyDevices } from '@/hooks/useMyDevices'

interface Props {
  myDevices: MyDevices
}

export function MyDevicesError(props: Props) {
  return (
    <LoadError
      title="Your devices could not be loaded"
      error={props.myDevices.loadError}
      onRetry={props.myDevices.reload}
    />
  )
}
