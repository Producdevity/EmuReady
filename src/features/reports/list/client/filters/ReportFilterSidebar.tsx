'use client'

import { motion } from 'framer-motion'
import { CircleX } from 'lucide-react'
import { type ReactNode } from 'react'
import { type ActiveFilterItem, ActiveFiltersSummary } from './ActiveFiltersSummary'
import { type CollapsedBadgeItem, CollapsedBadges } from './CollapsedBadges'
import { FilterSidebarShell } from './FilterSidebarShell'

interface Props {
  isCollapsed: boolean
  onToggleCollapse: () => void
  badges: CollapsedBadgeItem[]
  activeItems: ActiveFilterItem[]
  onClearAll: () => void
  children: ReactNode
}

export function ReportFilterSidebar(props: Props) {
  const activeCount = props.badges.reduce((sum, badge) => sum + badge.count, 0)

  return (
    <FilterSidebarShell
      isCollapsed={props.isCollapsed}
      onToggleCollapse={props.onToggleCollapse}
      title="Filters"
      totalActiveCount={activeCount}
      collapsedSummary={
        <>
          <CollapsedBadges items={props.badges} />
          {activeCount > 0 && (
            <motion.button
              key="clear-all-button"
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              onClick={props.onClearAll}
              className="w-8 h-8 rounded-lg bg-red-100 dark:bg-red-900/30 hover:bg-red-200 dark:hover:bg-red-900/50 flex items-center justify-center transition-colors"
              whileHover={{ scale: 1.1, rotate: 5 }}
              whileTap={{ scale: 0.95 }}
              aria-label="Clear all filters"
              title="Clear all filters"
            >
              <CircleX className="w-4 h-4 text-red-600 dark:text-red-400" />
            </motion.button>
          )}
        </>
      }
    >
      {props.children}
      <ActiveFiltersSummary showClearAll onClearAll={props.onClearAll} items={props.activeItems} />
    </FilterSidebarShell>
  )
}
