import { BookDashed, type LucideIcon } from 'lucide-react'
import { type ReactNode } from 'react'
import { EmptyState } from '@/components/ui'

interface Props {
  icon?: LucideIcon
  hasQuery: boolean
  title?: string
  queryTitle?: string
  description?: string
  queryDescription?: string
  action?: ReactNode
}

export function AdminTableNoResults(props: Props) {
  const title = props.hasQuery
    ? (props.queryTitle ?? 'No results found matching your search criteria.')
    : (props.title ?? 'No results.')
  const description = props.hasQuery ? props.queryDescription : props.description

  return (
    <EmptyState icon={props.icon ?? BookDashed} title={title} detail={description}>
      {props.action}
    </EmptyState>
  )
}
