'use client'

import { type ReactNode, type SubmitEventHandler, useId } from 'react'
import { SaveBar } from '@/components/admin'
import { Card } from '@/components/ui'

interface Props {
  changeCount: number
  isSaving: boolean
  onSubmit: SubmitEventHandler<HTMLFormElement>
  onCancel: () => void
  facts: ReactNode
  rating: ReactNode
  note: ReactNode
  settings: ReactNode
  errorSummary: ReactNode
}

export function AdminReportEditLayout(props: Props) {
  const formId = useId()

  return (
    <>
      <form id={formId} onSubmit={props.onSubmit} className="space-y-4.5">
        {props.errorSummary}
        <Card className="grid grid-cols-1 gap-5 sm:grid-cols-2">{props.facts}</Card>
        {props.rating}
        <Card>{props.note}</Card>
        {props.settings}
      </form>
      <SaveBar
        formId={formId}
        changeCount={props.changeCount}
        isSaving={props.isSaving}
        onCancel={props.onCancel}
      />
    </>
  )
}
