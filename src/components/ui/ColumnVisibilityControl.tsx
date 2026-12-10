'use client'

import { ChevronDown, Eye } from 'lucide-react'
import { useState } from 'react'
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
  const [isOpen, setIsOpen] = useState(false)
  const visibleCount = props.columns.filter((column) =>
    props.columnVisibility.isColumnVisible(column.key),
  ).length

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" icon={Eye} className={props.className}>
          Columns ({props.columnVisibility.isHydrated ? visibleCount : '...'}/{props.columns.length}
          )
          <ChevronDown
            className={cn('size-4 transition-transform', isOpen && 'rotate-180')}
            aria-hidden="true"
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label="Visible columns"
        className="flex max-h-[min(24rem,var(--radix-popover-content-available-height))] flex-col p-0"
      >
        <ColumnVisibilityOptions
          columns={props.columns}
          columnVisibility={props.columnVisibility}
        />
      </PopoverContent>
    </Popover>
  )
}
