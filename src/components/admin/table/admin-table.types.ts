import { type ReactNode } from 'react'

export interface AdminRowTitle {
  title: ReactNode
  detail?: ReactNode
  /** A cover, an avatar or an icon. */
  leading?: ReactNode
  href?: string
  onOpen?: () => void
}

interface ColumnBase {
  key: string
  label: string
  /** The smallest width in rem. */
  width: number
  /** The share of the space that is left over. Without it, the width is fixed. */
  grow?: number
  sortField?: string
}

export interface AdminTitleColumn<TRow> extends ColumnBase {
  getTitle: (row: TRow) => AdminRowTitle
}

export interface AdminColumn<TRow> extends ColumnBase {
  /** Hidden until someone turns it on. */
  isOptional?: boolean
  /** Null leaves the cell empty. */
  render: (row: TRow) => ReactNode
  /** On a phone: part of the line under the title, or at the end of the row. */
  inRow?: 'detail' | 'trailing'
}
