import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Props {
  name: ReactNode
  detail?: string | null
  isStrong?: boolean
}

export function TwoLines(props: Props) {
  return (
    <span className="min-w-0 flex-1">
      <span
        className={cn(
          'line-clamp-2 leading-5 wrap-anywhere',
          props.isStrong ? 'font-semibold' : 'font-medium',
        )}
      >
        {props.name}
      </span>
      {props.detail && (
        <span className="line-clamp-2 text-sm leading-4.5 text-soft wrap-anywhere">
          {props.detail}
        </span>
      )}
    </span>
  )
}
