import { type SegmentedControlOption } from '@/components/ui'
import { type TrendingDevicesSummary } from '@/schemas/device'

export type TimeRange = keyof TrendingDevicesSummary

export const TIME_RANGES: readonly SegmentedControlOption<TimeRange>[] = [
  { value: 'thisWeek', label: 'Week' },
  { value: 'thisMonth', label: 'Month' },
  { value: 'allTime', label: 'All time' },
]
