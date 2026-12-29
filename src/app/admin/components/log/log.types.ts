import { type ReactNode } from 'react'

export interface LogEntry {
  id: string
  title: string
  detail: string
  person: string | null | undefined
  trailing?: ReactNode
  date: Date
  facts: { label: string; value: ReactNode }[]
  data?: unknown
}
