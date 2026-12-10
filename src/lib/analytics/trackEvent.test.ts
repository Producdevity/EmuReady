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
    trackEvent('search', { search_term: 'a'.repeat(150), search_location: 'navbar' })

    expect(vi.mocked(gtag).mock.calls[0]?.[2]).toEqual({
      search_term: 'a'.repeat(100),
      search_location: 'navbar',
    })
  })

  it('throws on params that break the catalog in tests', () => {
    expect(() => trackEvent('search', { search_term: '', search_location: 'navbar' })).toThrow()
    expect(gtag).not.toHaveBeenCalled()
  })
})
