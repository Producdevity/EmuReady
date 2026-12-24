import { type ReactNode } from 'react'
import { LoadingSpinner, Modal } from '@/components/ui'
import { type ReportEditAccess } from '@/features/reports/edit/shared/report-edit.schemas'
import { ReportEditNotice } from './ReportEditNotice'

interface Props {
  title: string
  access: ReportEditAccess
  loadError: string | undefined
  isSaving: boolean
  onClose: () => void
  /** The form, once the report is loaded. */
  children: ReactNode
}

export function ReportEditDialog(props: Props) {
  return (
    <Modal
      isOpen
      onClose={props.onClose}
      title={props.title}
      closeOnBackdropClick={false}
      closeOnEscape={false}
      isBusy={props.isSaving}
      size="lg"
    >
      <div className="space-y-4">
        <ReportEditNotice access={props.access} />
        {props.loadError ? (
          <p role="alert" className="py-8 text-center text-red-600 dark:text-red-400">
            Couldn&apos;t load this report: {props.loadError}
          </p>
        ) : (
          <fieldset disabled={props.isSaving} className="min-w-0">
            {props.children ?? (
              <div className="flex items-center justify-center py-8">
                <LoadingSpinner text="Loading the report..." />
              </div>
            )}
          </fieldset>
        )}
      </div>
    </Modal>
  )
}
