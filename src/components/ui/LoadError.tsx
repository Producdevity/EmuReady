import { getLoadErrorReason } from '@/lib/trpc-client-errors'
import { Button } from './Button'
import { EmptyState } from './EmptyState'

interface Props {
  title: string
  detail?: string
  error?: unknown
  onRetry: () => void
  isRetrying?: boolean
  className?: string
}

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
