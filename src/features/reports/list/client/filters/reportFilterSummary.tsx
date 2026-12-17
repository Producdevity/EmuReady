import { Gamepad, Joystick, Rocket, Search } from 'lucide-react'
import { type ActiveFilterItem } from './ActiveFiltersSummary'
import { type CollapsedBadgeItem } from './CollapsedBadges'
import { type ReportHardwareFilters } from './report-filters.types'

interface SharedFilters {
  search: string
  systemIds: string[]
  emulatorIds: string[]
  performanceIds: number[]
}

export function reportFilterBadges(
  filters: SharedFilters,
  hardware: ReportHardwareFilters,
): CollapsedBadgeItem[] {
  return [
    {
      key: 'systems',
      count: filters.systemIds.length,
      icon: <Joystick className="w-4 h-4" />,
      cardBgClass: 'bg-purple-100 dark:bg-purple-900/30',
      iconColorClass: 'text-purple-600 dark:text-purple-400',
      badgeBgClass: 'bg-purple-500',
      delay: 0.05,
    },
    ...hardware.badges,
    {
      key: 'emulators',
      count: filters.emulatorIds.length,
      icon: <Gamepad className="w-4 h-4" />,
      cardBgClass: 'bg-orange-100 dark:bg-orange-900/30',
      iconColorClass: 'text-orange-600 dark:text-orange-400',
      badgeBgClass: 'bg-orange-500',
      delay: 0.2,
    },
    {
      key: 'performance',
      count: filters.performanceIds.length,
      icon: <Rocket className="w-4 h-4" />,
      cardBgClass: 'bg-red-100 dark:bg-red-900/30',
      iconColorClass: 'text-red-600 dark:text-red-400',
      badgeBgClass: 'bg-red-500',
      delay: 0.25,
    },
    {
      key: 'search',
      count: filters.search ? 1 : 0,
      icon: <Search className="w-4 h-4" />,
      cardBgClass: 'bg-yellow-100 dark:bg-yellow-900/30',
      iconColorClass: 'text-yellow-600 dark:text-yellow-400',
      badgeBgClass: 'bg-yellow-500',
      delay: 0.3,
    },
  ]
}

export function reportActiveFilterItems(
  filters: SharedFilters,
  hardware: ReportHardwareFilters,
): ActiveFilterItem[] {
  return [
    ...(filters.search
      ? [{ key: 'search', content: `Search: "${filters.search}"`, colorClass: 'bg-yellow-500' }]
      : []),
    ...selectedCountItem('systems', 'Systems', filters.systemIds, 'bg-blue-500'),
    ...hardware.activeItems,
    ...selectedCountItem('emulators', 'Emulators', filters.emulatorIds, 'bg-orange-500'),
    ...selectedCountItem('performance', 'Performance', filters.performanceIds, 'bg-red-500'),
  ]
}

export function selectedCountItem(
  key: string,
  label: string,
  ids: readonly unknown[],
  colorClass: string,
): ActiveFilterItem[] {
  if (ids.length === 0) return []
  return [{ key, content: `${label}: ${ids.length} selected`, colorClass }]
}
