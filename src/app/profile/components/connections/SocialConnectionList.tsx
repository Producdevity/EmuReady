'use client'

import { Users } from 'lucide-react'
import { type ReactNode } from 'react'
import { EmptyState, Pagination } from '@/components/ui'
import { ConnectionUserRow } from './ConnectionUserRow'
import { SocialConnectionListSkeleton } from './SocialConnectionListSkeleton'
import type { RouterOutput } from '@/types/trpc'

type VisibleFollowers = Extract<RouterOutput['social']['getFollowers'], { visibility: 'visible' }>

export type SocialUser = VisibleFollowers['items'][number]['follower']

type PaginationMeta = VisibleFollowers['pagination']

interface Props {
  items: { id: string; user: SocialUser }[] | undefined
  isPending: boolean
  pagination?: PaginationMeta
  onPageChange: (page: number) => void
  emptyMessage: string
  renderAction: (user: SocialUser) => ReactNode
  header?: ReactNode
  showActionSkeleton?: boolean
  actionSkeletonClassName?: string
  skeletonRows?: number
}

export function SocialConnectionList(props: Props) {
  if (props.isPending) {
    return (
      <div className="space-y-4">
        {props.header}
        <SocialConnectionListSkeleton
          actionClassName={props.actionSkeletonClassName ?? 'w-24'}
          rows={props.skeletonRows ?? 3}
          showAction={props.showActionSkeleton ?? true}
        />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {props.header}

      {!props.items || props.items.length === 0 ? (
        <EmptyState icon={Users} title={props.emptyMessage} className="py-8" />
      ) : (
        <div className="space-y-1">
          {props.items.map((item) => (
            <ConnectionUserRow
              key={item.id}
              user={item.user}
              action={props.renderAction(item.user)}
            />
          ))}
          {props.pagination && props.pagination.pages > 1 && (
            <div className="pt-4">
              <Pagination
                page={props.pagination.page}
                totalPages={props.pagination.pages}
                totalItems={props.pagination.total}
                itemsPerPage={props.pagination.limit}
                onPageChange={props.onPageChange}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
