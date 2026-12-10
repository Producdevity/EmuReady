import { beforeEach, describe, expect, it, vi } from 'vitest'
import { filterAnalytics } from './filterAnalytics'
import { trackEvent } from './trackEvent'

vi.mock('./trackEvent', () => ({ trackEvent: vi.fn() }))

describe('filterAnalytics', () => {
  beforeEach(() => vi.mocked(trackEvent).mockClear())

  it('sends a set action with the selected labels', () => {
    filterAnalytics.select('handheld', 'system', ['Nintendo Switch', 'PlayStation 2'])

    expect(trackEvent).toHaveBeenCalledWith('filter_change', {
      report_type: 'handheld',
      filter_name: 'system',
      filter_action: 'set',
      selected_count: 2,
      filter_value: 'Nintendo Switch, PlayStation 2',
    })
  })

  it('sends a clear action when nothing is selected', () => {
    filterAnalytics.select('pc', 'gpu', [])

    expect(trackEvent).toHaveBeenCalledWith('filter_change', {
      report_type: 'pc',
      filter_name: 'gpu',
      filter_action: 'clear',
      selected_count: 0,
      filter_value: undefined,
    })
  })

  it('sends clear_all for every filter', () => {
    filterAnalytics.clearAll('pc')

    expect(trackEvent).toHaveBeenCalledWith('filter_change', {
      report_type: 'pc',
      filter_name: 'all',
      filter_action: 'clear_all',
    })
  })
})
