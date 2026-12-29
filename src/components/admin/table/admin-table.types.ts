import { type ReactNode } from 'react'

export interface AdminRowTitle {
  title: ReactNode
  detail?: ReactNode
  leading?: ReactNode
  href?: string
  onOpen?: () => void
}

interface ColumnBase {
  key: string
  label: string
  /** In rem. */
  width: number
  grow?: number
  sortField?: string
}

export interface AdminTitleColumn<TRow> extends ColumnBase {
  getTitle: (row: TRow) => AdminRowTitle
}

export interface AdminColumn<TRow> extends ColumnBase {
  isOptional?: boolean
  render: (row: TRow) => ReactNode
  inRow?: 'detail' | 'trailing'
}
