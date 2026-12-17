'use client'

import useMounted from '@/hooks/useMounted'
import { localeMap, getLocale, formatters, type DateFormat } from '@/utils/date'

interface Props {
  date: Date | string
  format: DateFormat
  className?: string
}

export function LocalizedDate(props: Props) {
  const mounted = useMounted()
  const locale = mounted ? getLocale() : localeMap.en

  const dateObj = new Date(props.date)
  const formatter = formatters[props.format]
  const formatted = formatter(dateObj, locale)

  return (
    <time
      aria-label={formatted}
      dateTime={dateObj.toISOString()}
      className={props.className}
      suppressHydrationWarning
    >
      {formatted}
    </time>
  )
}
