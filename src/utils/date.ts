import { format, formatDistanceToNow } from 'date-fns'
import { de, enUS, es, fr, nl, type Locale } from 'date-fns/locale'
import { useSyncExternalStore } from 'react'
import { first } from 'remeda'

export const localeMap: Record<string, Locale> = {
  de: de,
  en: enUS,
  es: es,
  fr: fr,
  nl: nl,
}

export function getLocale(): Locale {
  if (typeof window !== 'undefined' && navigator?.language) {
    const lang = first(navigator.language.split('-')) ?? 'en'
    return localeMap[lang] ?? localeMap.en
  }
  return localeMap.en
}

function subscribeToLocale(onChange: () => void) {
  window.addEventListener('languagechange', onChange)
  return () => window.removeEventListener('languagechange', onChange)
}

function getServerLocale(): Locale {
  return localeMap.en
}

export type DateFormat =
  'date' | 'day' | 'shortMonthYear' | 'monthYear' | 'dateTime' | 'timeAgo' | 'year'

export const formatters: Record<DateFormat, (date: Date, locale: Locale) => string> = {
  date: (date, locale) => format(date, 'MMM d, yyyy', { locale }),
  day: (date, locale) => format(date, 'MMM d', { locale }),
  shortMonthYear: (date, locale) => format(date, 'MMM yyyy', { locale }),
  monthYear: (date, locale) => format(date, 'MMMM yyyy', { locale }),
  dateTime: (date, locale) => format(date, 'Pp', { locale }),
  timeAgo: (date, locale) => formatDistanceToNow(date, { addSuffix: true, locale }),
  year: (date, locale) => format(date, 'yyyy', { locale }),
}

/** English during server rendering and hydration, then the browser locale. */
export function useLocalizedDate() {
  const locale = useSyncExternalStore(subscribeToLocale, getLocale, getServerLocale)

  return {
    formatDate: (dateString: Date | string) => formatters.date(new Date(dateString), locale),
    formatDay: (date: Date | string) => formatters.day(new Date(date), locale),
    formatShortMonthYear: (date: Date | string) =>
      formatters.shortMonthYear(new Date(date), locale),
    formatMonthYear: (date: Date | string) => formatters.monthYear(new Date(date), locale),
    formatDateTime: (date: Date | string) => formatters.dateTime(new Date(date), locale),
    formatTimeAgo: (date: Date | string) => formatters.timeAgo(new Date(date), locale),
    formatYear: (date: Date | string) => formatters.year(new Date(date), locale),
  }
}

export function formatReleaseYear(date: Date | string | null | undefined): string {
  if (!date) return 'Unknown'
  try {
    const d = typeof date === 'string' ? new Date(date) : date
    if (isNaN(d.getTime())) return 'Unknown'
    const year = d.getFullYear()
    if (year < 1970 || year > 2100) return 'Unknown'
    return formatters.year(d, getLocale())
  } catch {
    return 'Unknown'
  }
}
