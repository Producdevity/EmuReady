import { type ReactNode } from 'react'

/** One entry of a log, in the words and parts that every log shows. */
export interface LogEntry {
  id: string
  /** Says what happened. */
  title: string
  detail: string
  /** The person whose picture stands in front. */
  person: string | null | undefined
  /** For example the change in points. */
  trailing?: ReactNode
  date: Date
  facts: { label: string; value: ReactNode }[]
  /** Whatever else was stored with the entry. */
  data?: unknown
}
