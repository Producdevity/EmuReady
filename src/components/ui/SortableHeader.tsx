'use client'

import { ChevronUp, ChevronDown } from 'lucide-react'
import { Prisma } from '@orm'
import type { SortDirection } from '@/types/api'

interface Props<TField extends string> {
  label: string
  field: TField
  currentSortField: string | null
  currentSortDirection: SortDirection | null
  onSort: (field: TField) => void
  className?: string
}

export function SortableHeader<TField extends string>(props: Props<TField>) {
  const isActive = props.currentSortField === props.field

  return (
    <th
      aria-sort={getAriaSort(isActive ? props.currentSortDirection : null)}
      className={`p-0 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase select-none group ${props.className ?? ''}`}
    >
      <button
        type="button"
        onClick={() => props.onSort(props.field)}
        className="flex w-full cursor-pointer items-center gap-1 px-4 py-2 text-left uppercase"
      >
        {props.label}
        <div className="flex flex-col opacity-70">
          {isActive && props.currentSortDirection === Prisma.SortOrder.asc ? (
            <ChevronUp className="w-4 h-4 text-blue-500" />
          ) : isActive && props.currentSortDirection === Prisma.SortOrder.desc ? (
            <ChevronDown className="w-4 h-4 text-blue-500" />
          ) : (
            <div className="opacity-0 group-hover:opacity-50 transition-opacity">
              <ChevronUp className="w-4 h-4" />
            </div>
          )}
        </div>
      </button>
    </th>
  )
}

function getAriaSort(direction: SortDirection | null) {
  if (direction === Prisma.SortOrder.asc) return 'ascending'
  if (direction === Prisma.SortOrder.desc) return 'descending'
  return undefined
}
