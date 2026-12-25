import { WifiOff } from 'lucide-react'
import { Button } from '@/components/ui'

const timeFormat = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })

interface Props {
  loadedAt: number
  onRetry: () => void
}

export function OfflineNotice(props: Props) {
  return (
    <div
      role="alert"
      className="mb-4.5 flex items-center gap-3 rounded-track bg-card-face py-2.5 pr-3 pl-4.5 shadow-raised"
    >
      <WifiOff aria-hidden className="size-5 shrink-0 text-warning" />
      <span className="flex-1">
        {props.loadedAt > 0
          ? `No internet connection. Results from ${timeFormat.format(props.loadedAt)}.`
          : 'No internet connection.'}
      </span>
      <Button variant="secondary" size="sm" onClick={props.onRetry}>
        Try again
      </Button>
    </div>
  )
}
