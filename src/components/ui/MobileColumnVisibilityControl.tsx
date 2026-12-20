'use client'

import { Settings2 } from 'lucide-react'
import { useState } from 'react'
import { type ColumnDefinition, type UseColumnVisibilityReturn } from '@/hooks/useColumnVisibility'
import { Button } from './Button'
import { ColumnVisibilityOptions } from './ColumnVisibilityOptions'
import { Modal } from './modals'

interface Props {
  columns: ColumnDefinition[]
  columnVisibility: UseColumnVisibilityReturn
}

export function MobileColumnVisibilityControl(props: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const visibleCount = props.columns.filter((column) =>
    props.columnVisibility.isColumnVisible(column.key),
  ).length

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setIsOpen(true)}
        aria-label="Column visibility settings"
        title="Column visibility settings"
      >
        <Settings2 />
      </Button>

      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={`Visible Columns (${visibleCount}/${props.columns.length})`}
      >
        <ColumnVisibilityOptions
          columns={props.columns}
          columnVisibility={props.columnVisibility}
        />
        <Button onClick={() => setIsOpen(false)} className="mt-4 w-full">
          Done
        </Button>
      </Modal>
    </>
  )
}
