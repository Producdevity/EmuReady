import { afterEach, describe, expect, it, vi } from 'vitest'
import { gtag } from './gtag'
import { trackEvent } from './trackEvent'

vi.mock('./gtag', () => ({ gtag: vi.fn() }))

describe('trackEvent', () => {
  afterEach(() => {
    vi.mocked(gtag).mockReset()
  })

  it('sends the event with its params', () => {
    trackEvent('report_vote', { report_type: 'pc', vote_direction: 'up' })

    expect(gtag).toHaveBeenCalledExactlyOnceWith('event', 'report_vote', {
      report_type: 'pc',
      vote_direction: 'up',
    })
  })

  it('drops undefined params', () => {
    trackEvent('report_view', {
      report_type: 'handheld',
      emulator_name: 'Dolphin',
      system_name: undefined,
    })

    expect(gtag).toHaveBeenCalledWith('event', 'report_view', {
      report_type: 'handheld',
      emulator_name: 'Dolphin',
    })
  })

  it('truncates string values to the GA4 limit of 100 characters', () => {
    trackEvent('navigation_click', { menu_item: 'a'.repeat(150), nav_location: 'main_nav' })

    expect(vi.mocked(gtag).mock.calls[0]?.[2]).toEqual({
      menu_item: 'a'.repeat(100),
      nav_location: 'main_nav',
    })
  })

  it('throws on params that break the catalog in tests', () => {
    expect(() =>
      trackEvent('navigation_click', { menu_item: '', nav_location: 'main_nav' }),
    ).toThrow()
    expect(gtag).not.toHaveBeenCalled()
  })
})
