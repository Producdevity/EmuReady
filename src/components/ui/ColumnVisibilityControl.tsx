'use client'

import { Grid3x2 } from 'lucide-react'
import { type ColumnDefinition, type UseColumnVisibilityReturn } from '@/hooks/useColumnVisibility'
import { cn } from '@/lib/utils'
import { Button } from './Button'
import { ColumnVisibilityOptions } from './ColumnVisibilityOptions'
import { Popover, PopoverContent, PopoverTrigger } from './Popover'

interface Props {
  columns: ColumnDefinition[]
  columnVisibility: UseColumnVisibilityReturn
  className?: string
}

export function ColumnVisibilityControl(props: Props) {
  const { columns, columnVisibility } = props
  const shownCount = columns.filter((column) => columnVisibility.isColumnVisible(column.key)).length

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="secondary"
          icon={Grid3x2}
          className={cn('data-[state=open]:text-accent', props.className)}
        >
          Columns
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label="Columns"
        className="flex max-h-[min(30rem,var(--radix-popover-content-available-height))] flex-col"
      >
        <h2 className="mb-1.5 font-semibold">{`Columns, ${shownCount} of ${columns.length}`}</h2>
        <ColumnVisibilityOptions columns={columns} columnVisibility={columnVisibility} />
      </PopoverContent>
    </Popover>
  )
}
