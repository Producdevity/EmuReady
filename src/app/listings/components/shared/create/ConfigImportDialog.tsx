'use client'

import { useRef } from 'react'
import { showReportField } from '@/app/listings/components/shared/form/showReportField'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  focusDialog,
  List,
  ListRow,
} from '@/components/ui'
import { formatCountLabel } from '@/utils/text'
import { type ImportSummary } from './config-import'

interface Props {
  summary: ImportSummary
  onClose: () => void
}

export function ConfigImportDialog(props: Props) {
  const { summary } = props
  const chosenField = useRef<string>(null)

  function handleCloseFocus(event: Event) {
    if (!chosenField.current) return
    event.preventDefault()
    showReportField(chosenField.current)
  }

  return (
    <Dialog open onOpenChange={props.onClose}>
      <DialogContent onOpenAutoFocus={focusDialog} onCloseAutoFocus={handleCloseFocus}>
        <DialogHeader>
          <DialogTitle>{`${formatCountLabel('setting', summary.filled)} filled in`}</DialogTitle>
          <DialogDescription>{`From ${summary.source}`}</DialogDescription>
        </DialogHeader>
        {summary.warnings.map((warning) => (
          <p key={warning} className="text-warning">
            {warning}
          </p>
        ))}
        {summary.missing.length > 0 && (
          <div>
            <h3 className="font-semibold">{`Still empty, ${summary.missing.length}`}</h3>
            <List surface="flat" className="mt-1 -mx-4 desk:-mx-5">
              {summary.missing.map((setting) => (
                <ListRow
                  key={setting.name}
                  title={setting.label}
                  trailing={<span className="text-sm text-soft">Fill in yourself</span>}
                  onClick={() => {
                    chosenField.current = setting.name
                    props.onClose()
                  }}
                />
              ))}
            </List>
          </div>
        )}
        <DialogFooter>
          <Button onClick={props.onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
