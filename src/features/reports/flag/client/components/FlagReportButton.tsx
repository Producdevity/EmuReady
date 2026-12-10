'use client'

import { Flag } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui'
import { type ListingType } from '@/schemas/common'
import { FlagReportDialog } from './FlagReportDialog'

interface Props {
  reportType: ListingType
  reportId: string
  authorId: string | null
  currentUserId?: string | null
  onSuccess: () => void
}

/** Lets a signed-in user tell the moderators about someone else's compatibility report. */
export function FlagReportButton(props: Props) {
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  if (!props.currentUserId || props.currentUserId === props.authorId) return null

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        icon={Flag}
        onClick={() => setIsDialogOpen(true)}
        className="text-gray-600 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 border-gray-300 dark:border-gray-600 hover:border-red-300 dark:hover:border-red-600"
      >
        Report
      </Button>

      {isDialogOpen && (
        <FlagReportDialog
          reportType={props.reportType}
          reportId={props.reportId}
          onClose={() => setIsDialogOpen(false)}
          onSuccess={() => {
            setIsDialogOpen(false)
            props.onSuccess()
          }}
        />
      )}
    </>
  )
}
