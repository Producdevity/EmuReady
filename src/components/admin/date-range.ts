import { endOfDay, parseISO, startOfDay } from 'date-fns'
import * as z from 'zod'

/** Days such as `2026-12-24`. Null leaves that side open. */
export interface DateRange {
  from: string | null
  to: string | null
}

const DaySchema = z.iso.date().nullable().catch(null)

export const DATE_RANGE_FILTERS = { from: DaySchema, to: DaySchema }

/** The range as moments in the time zone of the person, with the last day included. */
export function toDateInput(range: DateRange) {
  return {
    dateFrom: range.from ? startOfDay(parseISO(range.from)).toISOString() : undefined,
    dateTo: range.to ? endOfDay(parseISO(range.to)).toISOString() : undefined,
  }
}
