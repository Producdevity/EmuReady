'use client'

import { Trash2 } from 'lucide-react'
import { Button, useConfirmDialog } from '@/components/ui'
import { canDeleteReport } from '@/features/reports/delete/shared/report-delete.rules'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'

interface Props {
  report: Parameters<typeof canDeleteReport>[0]
  viewer: Parameters<typeof canDeleteReport>[1]
  isDeleting: boolean
  onDelete: () => Promise<void>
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
