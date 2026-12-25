import { getLoadErrorReason } from '@/lib/trpc-client-errors'
import { Button } from './Button'
import { EmptyState } from './EmptyState'

interface Props {
  title: string
  detail?: string
  /** What the request failed with. Tells the user why, unless there is a detail. */
  error?: unknown
  onRetry: () => void
  isRetrying?: boolean
  className?: string
}

/** Takes the place of the part of a page that could not be loaded. */
export function LoadError(props: Props) {
  const detail = props.detail ?? (props.error ? getLoadErrorReason(props.error) : undefined)

  return (
    <div role="alert">
      <EmptyState title={props.title} detail={detail} className={props.className}>
        <Button variant="secondary" isLoading={props.isRetrying} onClick={props.onRetry}>
          Try again
        </Button>
      </EmptyState>
    </div>
  )
}
