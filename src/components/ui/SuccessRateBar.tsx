'use client'

import { cn } from '@/lib/utils'
import { getSuccessRateBarColor } from '@/utils/badge-colors'
import { formatCountLabel } from '@/utils/text'
import { getBarWidth } from '@/utils/vote'

interface Props {
  rate: number
  voteCount?: number
  hideVoteCount?: boolean
  compact?: boolean
}

export function SuccessRateBar(props: Props) {
  const compact = props.compact ?? false
  const voteCount = props.voteCount ?? 0
  const roundedRate = Math.round(props.rate)
  const barColor = getSuccessRateBarColor(roundedRate)

  return (
    <div className={cn('relative flex flex-col gap-1', compact ? 'w-20' : 'w-full')}>
      <progress
        className="sr-only"
        aria-label="Report success rate"
        value={roundedRate}
        max={100}
        aria-valuetext={
          voteCount > 0
            ? `${roundedRate}% based on ${formatCountLabel('vote', voteCount)}`
            : `${roundedRate}%`
        }
      />
      <div
        aria-hidden="true"
        className={cn(
          'w-full overflow-hidden rounded-full bg-well shadow-sunken',
          compact ? 'h-1.5' : 'h-2',
        )}
      >
        <div
          className={cn('rounded-full', barColor, compact ? 'h-1.5' : 'h-2')}
          style={{
            width: `${getBarWidth(roundedRate, voteCount)}%`,
            transition: 'width 0.3s',
          }}
        />
      </div>
      {!props.hideVoteCount && !compact && (
        <span className="text-xs text-soft">
          {voteCount > 0
            ? `${roundedRate}% (${formatCountLabel('vote', voteCount)})`
            : `${roundedRate}%`}
        </span>
      )}
    </div>
  )
}
