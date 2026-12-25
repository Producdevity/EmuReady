import { Lock } from 'lucide-react'
import { EmptyState } from '@/components/ui'

interface Props {
  detail?: string
}

export function NoAccess(props: Props) {
  return (
    <EmptyState
      icon={Lock}
      title="You cannot open this page"
      detail={props.detail ?? 'Ask an admin for access.'}
    />
  )
}
