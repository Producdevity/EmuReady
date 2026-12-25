import { LoadError } from '@/components/ui'
import { getLoadErrorReason, getServerAnswer } from '@/lib/trpc-client-errors'

interface Props {
  error: unknown
  /** Takes the place of what the server said. */
  message?: string
  onRetry: () => void
  title?: string
}

export function AdminErrorState(props: Props) {
  return (
    <LoadError
      title={props.title ?? 'This page could not be loaded'}
      detail={props.message ?? getServerAnswer(props.error) ?? getLoadErrorReason(props.error)}
      onRetry={props.onRetry}
    />
  )
}
