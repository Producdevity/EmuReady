import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { trackEvent } from '@/lib/analytics'
import { useReportFormAnalytics } from './useReportFormAnalytics'

vi.mock('@/lib/analytics', () => ({ trackEvent: vi.fn() }))

describe.each(['handheld', 'pc'] as const)('%s report form analytics', (reportType) => {
  beforeEach(() => vi.clearAllMocks())

  it('reports the start of the form once', () => {
    const form = renderHook(() => useReportFormAnalytics(reportType))

    act(() => form.result.current.handleFormFocus())
    form.rerender()
    act(() => form.result.current.handleFormFocus())

    expect(trackEvent).toHaveBeenCalledExactlyOnceWith('report_form_start', {
      report_type: reportType,
    })
  })

  it.each([
    ['trackSubmit', 'report_form_submit', {}],
    ['trackCreate', 'report_create', {}],
    ['trackValidationError', 'report_form_error', { error_type: 'validation' }],
    ['trackServerError', 'report_form_error', { error_type: 'server' }],
    ['trackSignedOut', 'report_form_error', { error_type: 'signed_out' }],
  ] as const)('%s sends %s', (method, event, params) => {
    const form = renderHook(() => useReportFormAnalytics(reportType))

    form.result.current[method]()

    expect(trackEvent).toHaveBeenCalledExactlyOnceWith(event, {
      report_type: reportType,
      ...params,
    })
  })

  it('keeps the same callbacks between renders', () => {
    const form = renderHook(() => useReportFormAnalytics(reportType))
    const first = form.result.current

    form.rerender()

    expect(form.result.current).toBe(first)
  })
})
