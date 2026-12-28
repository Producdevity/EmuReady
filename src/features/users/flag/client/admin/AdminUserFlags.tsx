'use client'

import Link from 'next/link'
import { useState } from 'react'
import { AdminTableContainer, AdminTableNoResults } from '@/components/admin'
import { Badge, Button, LoadingSpinner, LocalizedDate, Pagination } from '@/components/ui'
import { USER_FLAG_REASONS } from '@/features/users/flag/client/flag-reasons'
import { type UserFlagQuery } from '@/features/users/flag/shared/user-flag.schemas'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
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
  if (flags.isPending) return <LoadingSpinner />
  if (flags.isError) return <p role="alert">{getErrorMessage(flags.error)}</p>
  const { pagination } = flags.data

  return (
    <>
      <AdminTableContainer>
        {flags.data.flags.length === 0 && (
          <AdminTableNoResults
            hasQuery={Boolean(props.query.search || props.query.status)}
            title="No user flags."
            action={
              pagination.page > 1 && (
                <Button variant="outline" onClick={() => props.onPageChange(1)}>
                  Back to first page
                </Button>
              )
            }
          />
        )}
        <ul className="divide-y divide-gray-200 dark:divide-gray-700">
          {flags.data.flags.map((flag) => {
            const open =
              flag.status === ReportStatus.PENDING || flag.status === ReportStatus.UNDER_REVIEW
            return (
              <li key={flag.id} className="space-y-2 p-4 text-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <Link className="font-semibold hover:underline" href={`/users/${flag.user.id}`}>
                    {flag.user.name || flag.user.id}
                  </Link>
                  <Badge variant="danger">{USER_FLAG_REASONS[flag.reason]}</Badge>
                  <Badge variant={open ? 'warning' : 'default'}>{statuses[flag.status]}</Badge>
                  {props.canManage && open && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="ml-auto"
                      onClick={() => setSelected(flag)}
                    >
                      Review flag
                    </Button>
                  )}
                </div>
                <p className="text-gray-600 dark:text-gray-400">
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
                  <p className="text-gray-600 dark:text-gray-400">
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
        </ul>
      </AdminTableContainer>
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
