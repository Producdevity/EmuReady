import { type ReactNode } from 'react'
import { type ActiveFilterItem } from './ActiveFiltersSummary'
import { type CollapsedBadgeItem } from './CollapsedBadges'

export interface ReportHardwareFilters {
  fields: ReactNode
  notices?: ReactNode
  badges: CollapsedBadgeItem[]
  activeItems: ActiveFilterItem[]
  clear: () => void
}

export interface FilterOption {
  id: string
  name: string
}

export interface PerformanceOption {
  id: number
  label: string
}
