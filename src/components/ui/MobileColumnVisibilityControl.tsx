'use client'

import { motion, AnimatePresence } from 'framer-motion'
import { Eye, X, Settings2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui'
import { type ColumnDefinition, type UseColumnVisibilityReturn } from '@/hooks/useColumnVisibility'
import { cn } from '@/lib/utils'
import { ColumnVisibilityOptions } from './ColumnVisibilityOptions'

interface Props {
  columns: ColumnDefinition[]
  columnVisibility: UseColumnVisibilityReturn
  className?: string
  triggerClassName?: string
}

export function MobileColumnVisibilityControl(props: Props) {
  const [isOpen, setIsOpen] = useState(false)

  const visibleCount = props.columns.filter((col) =>
    props.columnVisibility.isColumnVisible(col.key),
  ).length

  return (
    <>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={cn(
          'p-1.5 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded transition-colors',
          props.triggerClassName,
        )}
        aria-label="Column visibility settings"
        title="Column visibility settings"
      >
        <Settings2 className="w-4 h-4" />
      </button>

      {/* Mobile Sheet */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
            />

            {/* Sheet Content */}
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className={cn(
                'fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-900 rounded-t-2xl shadow-xl z-50',
                'max-h-[80vh] flex flex-col',
                props.className,
              )}
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                  <Eye className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  Visible Columns ({visibleCount}/{props.columns.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                  aria-label="Close"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <ColumnVisibilityOptions
                columns={props.columns}
                columnVisibility={props.columnVisibility}
              />

              {/* Footer */}
              <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                <Button onClick={() => setIsOpen(false)} className="w-full" variant="primary">
                  Done
                </Button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
