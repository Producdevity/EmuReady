import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface SkeletonColumn {
  label: string
  cell: ReactNode
}

function Bar(props: { className: string }) {
  return <div className={cn('bg-gray-200 dark:bg-gray-700', props.className)} />
}

const columns = {
  device: { label: 'Device', cell: <Bar className="h-4 w-48 rounded" /> },
  emulator: { label: 'Emulator', cell: <Bar className="h-4 w-24 rounded" /> },
  performance: { label: 'Performance', cell: <Bar className="h-5 w-32 rounded-full" /> },
  author: { label: 'Author', cell: <Bar className="h-4 w-40 rounded" /> },
  comments: { label: 'Comments', cell: <Bar className="h-4 w-10 rounded" /> },
  created: { label: 'Created', cell: <Bar className="h-4 w-24 rounded" /> },
  actions: {
    label: 'Actions',
    cell: (
      <div className="flex justify-end gap-2">
        <Bar className="h-8 w-10 rounded-md" />
        <Bar className="h-8 w-10 rounded-md" />
      </div>
    ),
  },
} satisfies Record<string, SkeletonColumn>

const handheldColumns = [
  columns.device,
  columns.emulator,
  columns.performance,
  columns.author,
  columns.comments,
  columns.actions,
]

const pcColumns = [
  columns.performance,
  columns.author,
  columns.comments,
  columns.created,
  columns.actions,
]

interface SkeletonTableProps {
  titleWidth: string
  columns: SkeletonColumn[]
  className?: string
}

function SkeletonTable(props: SkeletonTableProps) {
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

export function GameDetailsPageSkeleton() {
  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8 px-4" aria-busy="true">
      <output className="sr-only">Loading game details</output>
      <div className="max-w-6xl mx-auto animate-pulse">
        {/* Back button */}
        <div className="mb-4 md:mb-6">
          <div className="h-8 w-24 rounded-md bg-gray-200 dark:bg-gray-700" />
        </div>

        {/* Game header card */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 mb-8">
          <div className="flex flex-col md:flex-row gap-8">
            {/* Image placeholder */}
            <div className="w-full md:w-1/4 md:min-w-[300px] md:flex-none flex-shrink-0">
              <div className="w-full h-64 md:h-[400px] rounded-lg bg-gray-200 dark:bg-gray-700" />
            </div>

            {/* Content placeholder */}
            <div className="flex-1 min-w-0">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div className="space-y-3">
                  <div className="h-8 w-2/3 rounded bg-gray-200 dark:bg-gray-700" />
                  <div className="h-5 w-40 rounded bg-gray-200 dark:bg-gray-700" />
                  <div className="h-5 w-56 rounded bg-gray-200 dark:bg-gray-700" />
                </div>
                <div className="h-9 w-28 rounded-md bg-gray-200 dark:bg-gray-700" />
              </div>
            </div>
          </div>
        </div>

        <SkeletonTable titleWidth="w-48" columns={handheldColumns} />
        <SkeletonTable titleWidth="w-40" columns={pcColumns} className="mt-8" />
      </div>
    </main>
  )
}
