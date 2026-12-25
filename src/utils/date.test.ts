import { act, renderHook, waitFor } from '@testing-library/react'
import { enUS, nl } from 'date-fns/locale'
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { formatters, useLocalizedDate } from '@/utils/date'

afterEach(() => vi.restoreAllMocks())

describe('date utilities', () => {
  it('updates localized formatting when the browser language changes', async () => {
    const language = vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-US')
    const date = new Date('2025-05-10T12:00:00Z')
    const view = renderHook(() => useLocalizedDate())
    expect(view.result.current.formatDate(date)).toBe(formatters.date(date, enUS))

    act(() => {
      language.mockReturnValue('nl-NL')
      window.dispatchEvent(new Event('languagechange'))
    })
    await waitFor(() =>
      expect(view.result.current.formatDate(date)).toBe(formatters.date(date, nl)),
    )
  })

  describe('days and times of a timeline', () => {
    const now = new Date(2026, 4, 10, 15, 30)

    beforeEach(() => vi.useFakeTimers({ now }))
    afterEach(() => vi.useRealTimers())

    it.each([
      [new Date(2026, 4, 10, 0, 5), 'Today'],
      [new Date(2026, 4, 9, 23, 55), 'Yesterday'],
      [new Date(2026, 4, 8, 12, 0), 'May 8th, 2026'],
    ])('names the day of %s', (date, label) => {
      expect(formatters.day(date, enUS)).toBe(label)
    })

    it.each([
      [new Date(2026, 4, 10, 15, 30), '1 min'],
      [new Date(2026, 4, 10, 15, 18), '12 min'],
      [new Date(2026, 4, 10, 12, 0), '3 hr'],
      [new Date(2026, 4, 9, 21, 40), '9:40 PM'],
    ])('shows the time of %s', (date, label) => {
      expect(formatters.timeOfDay(date, enUS)).toBe(label)
    })
  })
})
