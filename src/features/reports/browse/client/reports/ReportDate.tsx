'use client'

import { isSameYear } from 'date-fns'
import { useState } from 'react'
import { useLocalizedDate } from '@/utils/date'

interface Props {
  date: Date
}

/** "Dec 23", or "Dec 2024" for a report from another year. */
export function ReportDate(props: Props) {
  const [today] = useState(() => new Date())
  const { formatShortDate, formatShortMonthYear } = useLocalizedDate()

  return (
    <time dateTime={props.date.toISOString()} className="whitespace-nowrap">
      {isSameYear(props.date, today)
        ? formatShortDate(props.date)
        : formatShortMonthYear(props.date)}
    </time>
  )
}
