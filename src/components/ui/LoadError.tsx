import { Button } from './Button'
import { EmptyState } from './EmptyState'

interface Props {
  title: string
  detail?: string
  onRetry: () => void
  isRetrying?: boolean
  className?: string
}

/** Takes the place of the part of a page that could not be loaded. */
export function LoadError(props: Props) {
  return (
    <div role="alert">
      <EmptyState title={props.title} detail={props.detail} className={props.className}>
        <Button variant="secondary" isLoading={props.isRetrying} onClick={props.onRetry}>
          Try again
        </Button>
      </EmptyState>
    </div>
  )
}
