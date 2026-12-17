'use client'

import { Trash2 } from 'lucide-react'
import { Button, useConfirmDialog } from '@/components/ui'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus } from '@orm'

interface Props {
  report: { authorId: string | null; status: ApprovalStatus }
  viewer: { id: string; permissions: string[] } | null | undefined
  isDeleting: boolean
  onDelete: () => Promise<void>
}

/** Mirrors the server rule: authors delete their own pending reports, moderators with the permission delete any. */
export function canDeleteReport(report: Props['report'], viewer: Props['viewer']): boolean {
  if (!viewer) return false
  if (hasPermission(viewer.permissions, PERMISSIONS.DELETE_ANY_LISTING)) return true
  return report.authorId === viewer.id && report.status === ApprovalStatus.PENDING
}

export function DeleteReportButton(props: Props) {
  const confirm = useConfirmDialog()
  if (!canDeleteReport(props.report, props.viewer)) return null

  async function handleDelete() {
    const confirmed = await confirm({
      title: 'Delete Compatibility Report',
      description:
        'Are you sure you want to delete this Compatibility Report? This cannot be undone.',
      confirmText: 'Delete',
      confirmVariant: 'destructive',
    })
    if (!confirmed) return
    try {
      await props.onDelete()
      toast.success('Compatibility Report deleted')
    } catch (error) {
      toast.error(`Failed to delete the Compatibility Report: ${getErrorMessage(error)}`)
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      icon={Trash2}
      onClick={() => void handleDelete()}
      isLoading={props.isDeleting}
      disabled={props.isDeleting}
      className="w-full text-red-600 dark:text-red-400"
    >
      Delete
    </Button>
  )
}
