'use client'

import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button, useConfirmDialog } from '@/components/ui'
import {
  DeleteReportDialog,
  type NamedReport,
} from '@/features/reports/delete/client/DeleteReportDialog'
import { useReportDeletion } from '@/features/reports/delete/client/useReportDeletion'
import {
  canDeleteReport,
  canManageDeletedReports,
  isAuthorNotifiedOfDeletion,
} from '@/features/reports/delete/shared/report-delete.rules'
import { type ListingType } from '@/schemas/common'

interface Props {
  reportType: ListingType
  report: Parameters<typeof canDeleteReport>[0] & NamedReport & { id: string }
  viewer: Parameters<typeof canDeleteReport>[1]
  onDeleted: () => void
}

export function DeleteReportButton(props: Props) {
  const confirm = useConfirmDialog()
  const deletion = useReportDeletion(props.reportType)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  if (!canDeleteReport(props.report, props.viewer)) return null

  const isStaff = canManageDeletedReports(props.viewer?.permissions)

  async function handleAuthorDelete() {
    const confirmed = await confirm({
      title: 'Delete Compatibility Report',
      description: 'It disappears from the site right away, and you cannot bring it back.',
      confirmText: 'Delete',
      confirmVariant: 'destructive',
    })
    if (!confirmed) return
    if (await deletion.remove({ id: props.report.id }, { canUndo: false })) props.onDeleted()
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        icon={Trash2}
        onClick={() => (isStaff ? setIsDialogOpen(true) : void handleAuthorDelete())}
        isLoading={deletion.isDeleting}
        disabled={deletion.isDeleting}
        className="w-full text-red-600 dark:text-red-400"
      >
        Delete
      </Button>
      {isDialogOpen && (
        <DeleteReportDialog
          report={props.report}
          isAuthorNotified={isAuthorNotifiedOfDeletion(props.report.authorId, props.viewer?.id)}
          isDeleting={deletion.isDeleting}
          onClose={() => setIsDialogOpen(false)}
          onDelete={async (details) => {
            if (!(await deletion.remove({ id: props.report.id, ...details }, { canUndo: true })))
              return
            setIsDialogOpen(false)
            props.onDeleted()
          }}
        />
      )}
    </>
  )
}
