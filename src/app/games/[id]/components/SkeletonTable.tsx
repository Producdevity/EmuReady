import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Bar } from './Bar'

export interface SkeletonColumn {
  label: string
  cell: ReactNode
}

interface Props {
  titleWidth: string
  columns: SkeletonColumn[]
  className?: string
}

export function SkeletonTable(props: Props) {
  return (
    <div className={cn('bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6', props.className)}>
      <Bar className={cn('h-6 rounded mb-6', props.titleWidth)} />
      <div className="overflow-x-auto">
        <table
          aria-hidden="true"
          className="min-w-full divide-y divide-gray-200 dark:divide-gray-700"
        >
          <thead className="bg-gray-50 dark:bg-gray-900">
            <tr>
              {props.columns.map((column) => (
                <th
                  key={column.label}
                  aria-hidden="true"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider"
                >
                  <Bar className="h-4 w-20 rounded" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
            {[...Array(3)].map((_, row) => (
              <tr key={row} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                {props.columns.map((column) => (
                  <td key={column.label} aria-hidden="true" className="px-6 py-4 whitespace-nowrap">
                    {column.cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
