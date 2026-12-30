'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  Card,
  EmptyState,
  Badge,
  Button,
  List,
  ListSkeleton,
  LoadError,
  LocalizedDate,
  Pagination,
} from '@/components/ui'
import { USER_FLAG_REASONS } from '@/features/users/flag/client/flag-reasons'
import { type UserFlagQuery } from '@/features/users/flag/shared/user-flag.schemas'
import { api } from '@/lib/api'
import { getServerAnswer } from '@/lib/trpc-client-errors'
import { type RouterOutput } from '@/types/trpc'
import { ReportStatus } from '@orm'
import { UserFlagReviewDialog } from './UserFlagReviewDialog'

interface Props {
  query: UserFlagQuery
  onPageChange: (page: number) => void
  canManage: boolean
}

type Flag = RouterOutput['userFlags']['get']['flags'][number]

const statuses = {
  [ReportStatus.PENDING]: 'Pending',
  [ReportStatus.UNDER_REVIEW]: 'Under review',
  [ReportStatus.RESOLVED]: 'Resolved',
  [ReportStatus.DISMISSED]: 'Dismissed',
}

export function AdminUserFlags(props: Props) {
  const flags = api.userFlags.get.useQuery(props.query)
  const [selected, setSelected] = useState<Flag | null>(null)
  if (flags.isPending) {
    return (
      <>
        <output className="sr-only">Loading user flags</output>
        <ListSkeleton rows={5} />
      </>
    )
  }
  if (flags.isError) {
    return (
      <LoadError
        title="The user flags could not be loaded"
        detail={getServerAnswer(flags.error) ?? undefined}
        error={flags.error}
        onRetry={() => flags.refetch()}
        isRetrying={flags.isRefetching}
      />
    )
  }
  const { pagination } = flags.data

  return (
    <>
      {flags.data.flags.length === 0 ? (
        <Card>
          <EmptyState title="No user flags">
            {pagination.page > 1 && (
              <Button variant="secondary" onClick={() => props.onPageChange(1)}>
                Back to first page
              </Button>
            )}
          </EmptyState>
        </Card>
      ) : (
        <List>
          {flags.data.flags.map((flag) => {
            const open =
              flag.status === ReportStatus.PENDING || flag.status === ReportStatus.UNDER_REVIEW
            return (
              <li key={flag.id} className="space-y-2 p-4 text-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <Link className="font-semibold hover:underline" href={`/users/${flag.user.id}`}>
                    {flag.user.name || flag.user.id}
                  </Link>
                  <Badge>{USER_FLAG_REASONS[flag.reason]}</Badge>
                  <Badge>{statuses[flag.status]}</Badge>
                  {props.canManage && open && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="ml-auto"
                      onClick={() => setSelected(flag)}
                    >
                      Review flag
                    </Button>
                  )}
                </div>
                <p className="text-soft">
                  Flagged by{' '}
                  <Link className="hover:underline" href={`/users/${flag.reportedBy.id}`}>
                    {flag.reportedBy.name || flag.reportedBy.id}
                  </Link>
                  {' on '}
                  <LocalizedDate date={flag.createdAt} format="date" />
                </p>
                {flag.description && (
                  <p className="whitespace-pre-wrap wrap-anywhere">{flag.description}</p>
                )}
                {flag.reviewedAt && (
                  <p className="text-soft">
                    Reviewed by {flag.reviewedBy?.name || flag.reviewedBy?.id || 'Deleted user'} on{' '}
                    <LocalizedDate date={flag.reviewedAt} format="date" />
                  </p>
                )}
                {flag.reviewNotes && (
                  <p className="whitespace-pre-wrap wrap-anywhere">
                    <strong>Review notes</strong> {flag.reviewNotes}
                  </p>
                )}
              </li>
            )
          })}
        </List>
      )}
      {pagination.pages > 1 && (
        <Pagination
          page={pagination.page}
          totalPages={pagination.pages}
          totalItems={pagination.total}
          itemsPerPage={pagination.limit}
          onPageChange={props.onPageChange}
        />
      )}
      {selected && <UserFlagReviewDialog flag={selected} onClose={() => setSelected(null)} />}
    </>
  )
}
