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
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="p-1.5 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded transition-colors"
        aria-label="Column visibility settings"
        title="Column visibility settings"
      >
        <Settings2 className="w-4 h-4" />
      </button>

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
