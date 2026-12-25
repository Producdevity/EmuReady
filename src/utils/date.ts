import {
  differenceInMinutes,
  format,
  formatDistanceToNow,
  isToday,
  isYesterday,
  isThisYear,
  type Locale,
} from 'date-fns'
import { minutesInHour } from 'date-fns/constants'
import { enUS } from 'date-fns/locale/en-US'
import { useSyncExternalStore } from 'react'
import { capitalize } from 'remeda'

const locales: Record<string, Locale> = { en: enUS }

const localeLoaders: Record<string, () => Promise<Locale>> = {
  de: async () => (await import('date-fns/locale/de')).de,
  es: async () => (await import('date-fns/locale/es')).es,
  fr: async () => (await import('date-fns/locale/fr')).fr,
  nl: async () => (await import('date-fns/locale/nl')).nl,
}

function getLanguage() {
  return navigator.language.split('-')[0]
}

function getLocale(): Locale {
  return locales[getLanguage()] ?? enUS
}

function getServerLocale(): Locale {
  return enUS
}

function subscribeToLocale(onChange: () => void) {
  async function loadLocale() {
    const language = getLanguage()
    const load = localeLoaders[language]
    if (load) locales[language] ??= await load()
    onChange()
  }
  void loadLocale()
  window.addEventListener('languagechange', loadLocale)
  return () => window.removeEventListener('languagechange', loadLocale)
}

/** English during server rendering, hydration and loading, then the browser locale. */
export function useDateLocale() {
  return useSyncExternalStore(subscribeToLocale, getLocale, getServerLocale)
}

export type DateFormat =
  | 'date'
  | 'day'
  | 'shortDate'
  | 'shortMonthYear'
  | 'monthYear'
  | 'dateTime'
  | 'timeAgo'
  | 'timeOfDay'
  | 'year'

export const formatters: Record<DateFormat, (date: Date, locale: Locale) => string> = {
  date: (date, locale) => format(date, 'MMM d, yyyy', { locale }),
  day: formatDay,
  /** The year only when it is not this one. */
  shortDate: (date, locale) => format(date, isThisYear(date) ? 'MMM d' : 'MMM d, yyyy', { locale }),
  shortMonthYear: (date, locale) => format(date, 'MMM yyyy', { locale }),
  monthYear: (date, locale) => format(date, 'MMMM yyyy', { locale }),
  dateTime: (date, locale) => format(date, 'PPp', { locale }),
  timeAgo: (date, locale) => formatDistanceToNow(date, { addSuffix: true, locale }),
  timeOfDay: formatTimeOfDay,
  year: (date, locale) => format(date, 'yyyy', { locale }),
}

function formatDay(date: Date, locale: Locale) {
  if (!isToday(date) && !isYesterday(date)) return format(date, 'PPP', { locale })
  const label = new Intl.RelativeTimeFormat(locale.code, { numeric: 'auto' }).format(
    isToday(date) ? 0 : -1,
    'day',
  )
  return capitalize(label)
}

/** Belongs under a day heading: how long ago for today, the clock time for other days. */
function formatTimeOfDay(date: Date, locale: Locale) {
  if (!isToday(date)) return format(date, 'p', { locale })
  const minutes = Math.max(1, differenceInMinutes(new Date(), date))
  const isUnderAnHour = minutes < minutesInHour
  return new Intl.NumberFormat(locale.code, {
    style: 'unit',
    unit: isUnderAnHour ? 'minute' : 'hour',
    unitDisplay: 'short',
  }).format(isUnderAnHour ? minutes : Math.floor(minutes / minutesInHour))
}

export function useLocalizedDate() {
  const locale = useDateLocale()

  return {
    formatDate: (dateString: Date | string) => formatters.date(new Date(dateString), locale),
    formatDay: (date: Date | string) => formatters.day(new Date(date), locale),
    formatShortDate: (date: Date | string) => formatters.shortDate(new Date(date), locale),
    formatShortMonthYear: (date: Date | string) =>
      formatters.shortMonthYear(new Date(date), locale),
    formatMonthYear: (date: Date | string) => formatters.monthYear(new Date(date), locale),
    formatDateTime: (date: Date | string) => formatters.dateTime(new Date(date), locale),
    formatTimeAgo: (date: Date | string) => formatters.timeAgo(new Date(date), locale),
    formatYear: (date: Date | string) => formatters.year(new Date(date), locale),
  }
}
