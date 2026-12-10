import { useCallback, useMemo, useRef } from 'react'
import { type ReportType, trackEvent } from '@/lib/analytics'

/** Report submission funnel: start (first field focus), submit, error, create. */
export function useReportFormAnalytics(reportType: ReportType) {
  const started = useRef(false)

  const handleFormFocus = useCallback(() => {
    if (started.current) return
    started.current = true
    trackEvent('report_form_start', { report_type: reportType })
  }, [reportType])

  return useMemo(
    () => ({
      handleFormFocus,
      trackSubmit: () => trackEvent('report_form_submit', { report_type: reportType }),
      trackCreate: () => trackEvent('report_create', { report_type: reportType }),
      trackValidationError: () =>
        trackEvent('report_form_error', { report_type: reportType, error_type: 'validation' }),
      trackServerError: () =>
        trackEvent('report_form_error', { report_type: reportType, error_type: 'server' }),
      trackSignedOut: () =>
        trackEvent('report_form_error', { report_type: reportType, error_type: 'signed_out' }),
    }),
    [handleFormFocus, reportType],
  )
}
