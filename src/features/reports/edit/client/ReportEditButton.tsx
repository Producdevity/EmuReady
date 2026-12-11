'use client'

import { Edit3 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui'
import { type ReportEditAccess } from '../shared/report-edit.schemas'

interface Props {
  accessQuery: { data: ReportEditAccess | undefined; isError: boolean }
  renderDialog: (dialog: {
    isOpen: boolean
    access: ReportEditAccess
    onClose: () => void
  }) => ReactNode
}

export function ReportEditButton(props: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const access = props.accessQuery.data
  if (!access) return null

  const canStart = access.canEdit && !props.accessQuery.isError
  // An open dialog stays, so nobody loses what they typed when their access ends.
  if (!canStart && !isOpen) return null

  return (
    <>
      {canStart && (
        <Button
          variant="outline"
          size="sm"
          icon={Edit3}
          onClick={() => setIsOpen(true)}
          aria-label="Edit report"
        >
          <span className="hidden sm:inline">Edit</span>
        </Button>
      )}
      {props.renderDialog({ isOpen, access, onClose: () => setIsOpen(false) })}
    </>
  )
}
