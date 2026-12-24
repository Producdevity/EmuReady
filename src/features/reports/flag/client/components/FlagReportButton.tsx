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

export function FlagReportButton(props: Props) {
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  if (!props.currentUserId || props.currentUserId === props.authorId) return null

  return (
    <>
      <Button variant="secondary" size="sm" icon={Flag} onClick={() => setIsDialogOpen(true)}>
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
