import type { ReactNode } from 'react'

export interface ReportPagination {
  page: number
  pages: number
  total: number
  limit?: number
}

export interface ReportStats {
  total?: number
  approved?: number
  pending?: number
  rejected?: number
}

export interface ReportHardwareColumn<TReport, TSortField extends string> {
  key: string
  label: string
  sortField: TSortField
  defaultVisible?: boolean
  render: (report: TReport) => ReactNode
}
