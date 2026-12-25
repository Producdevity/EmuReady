import { useEffect, useEffectEvent } from 'react'

/** Tells the page around a form whether the form has unsaved changes. */
export function useReportChanges(hasChanges: boolean, report: (hasChanges: boolean) => void) {
  const reportChanges = useEffectEvent(report)
  useEffect(() => reportChanges(hasChanges), [hasChanges])
}
