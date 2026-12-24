'use client'

import Link from 'next/link'
import { type SubmitEventHandler, type ReactNode } from 'react'
import { ApprovalStatusBadge, LocalizedDate, Button } from '@/components/ui'
import { type ApprovalStatus } from '@orm'

interface Props {
  report: {
    id: string
    status: ApprovalStatus
    createdAt: Date
    author: { name: string | null } | null
  }
  cancelHref: string
  isSubmitting: boolean
  isDirty: boolean
  onSubmit: SubmitEventHandler<HTMLFormElement>
  children: ReactNode
}

export function AdminReportEditLayout(props: Props) {
  return (
    <div className="max-w-4xl">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
        <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Compatibility Report Details
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">ID: {props.report.id}</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Author: {props.report.author?.name ?? 'Unknown'}
              </p>
            </div>
            <div className="text-right">
              <ApprovalStatusBadge status={props.report.status} />
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Created: <LocalizedDate date={props.report.createdAt} format="date" />
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={props.onSubmit} className="space-y-6">
          {props.children}

          <div className="flex justify-end gap-3 pt-6 border-t border-gray-200 dark:border-gray-700">
            <Button variant="secondary" asChild disabled={props.isSubmitting}>
              <Link href={props.cancelHref}>Cancel</Link>
            </Button>
            <Button
              type="submit"
              isLoading={props.isSubmitting}
              disabled={props.isSubmitting || !props.isDirty}
            >
              Save Changes
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
