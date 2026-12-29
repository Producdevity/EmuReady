import { useEffect, useEffectEvent } from 'react'

export function useReportChanges(hasChanges: boolean, report: (hasChanges: boolean) => void) {
  const reportChanges = useEffectEvent(report)
  useEffect(() => reportChanges(hasChanges), [hasChanges])
}
