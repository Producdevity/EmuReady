'use client'

import { isSameYear } from 'date-fns'
import { useState } from 'react'
import useMounted from '@/hooks/useMounted'
import { useLocalizedDate } from '@/utils/date'

interface Props {
  date: Date
}

/** "Dec 23", or "Dec 2024" for a report from another year. */
export function ReportDate(props: Props) {
  const isMounted = useMounted()
  const [today] = useState(() => new Date())
  const { formatShortDate, formatShortMonthYear } = useLocalizedDate()

  return (
    <time
      // React keeps the text of the server, whose day can be another one, until the key changes.
      key={isMounted ? 'browser' : 'server'}
      dateTime={props.date.toISOString()}
      className="whitespace-nowrap"
      suppressHydrationWarning
    >
      {isSameYear(props.date, today)
        ? formatShortDate(props.date)
        : formatShortMonthYear(props.date)}
    </time>
  )
}
