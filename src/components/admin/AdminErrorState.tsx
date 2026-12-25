import { LoadError } from '@/components/ui'

interface Props {
  message: string
  onRetry: () => void
  title?: string
}

export function AdminErrorState(props: Props) {
  return (
    <LoadError
      title={props.title ?? 'This page could not be loaded'}
      detail={props.message}
      onRetry={props.onRetry}
    />
  )
}
