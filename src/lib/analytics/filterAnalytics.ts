import { type AnalyticsEventParams, type ReportType } from './events'
import { trackEvent } from './trackEvent'

export type SelectableFilter = Exclude<AnalyticsEventParams<'filter_change'>['filter_name'], 'all'>

export const filterAnalytics = {
  select(reportType: ReportType, filterName: SelectableFilter, selectedLabels: string[]) {
    trackEvent('filter_change', {
      report_type: reportType,
      filter_name: filterName,
      filter_action: selectedLabels.length === 0 ? 'clear' : 'set',
      selected_count: selectedLabels.length,
      filter_value: selectedLabels.length === 0 ? undefined : selectedLabels.join(', '),
    })
  },
  clearAll(reportType: ReportType) {
    trackEvent('filter_change', {
      report_type: reportType,
      filter_name: 'all',
      filter_action: 'clear_all',
    })
  },
}
