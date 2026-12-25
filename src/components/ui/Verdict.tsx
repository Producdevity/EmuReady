import { type ReactNode } from 'react'
import { getRatingColors } from '@/data/ratings'
import { cn } from '@/lib/utils'
import { type PerformanceRank } from '@/types/api'

interface Props {
  label: string
  rank?: PerformanceRank
  /** For a text that only holds the place of a rating. */
  isMuted?: boolean
  children?: ReactNode
  className?: string
}

export function Verdict(props: Props) {
  return (
    <p className={cn('text-soft', props.className)}>
      <strong
        className={cn(
          'block text-verdict wrap-anywhere',
          props.rank === undefined
            ? !props.isMuted && 'text-ink'
            : getRatingColors(props.rank).text,
        )}
      >
        {props.label}
      </strong>
      {props.children}
    </p>
  )
}
