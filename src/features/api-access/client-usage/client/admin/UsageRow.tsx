import { parseISO } from 'date-fns'
import { ChevronDown } from 'lucide-react'
import { type PropsWithChildren, useState } from 'react'
import { LocalizedDate } from '@/components/ui'
import { cn } from '@/lib/utils'
import { USAGE_ROW_STYLES, type UsageLevel } from './usage-row.styles'

interface Props extends PropsWithChildren {
  label: string
  level: UsageLevel
  usage: { calls: number; lastCalledOn: string | null }
}

export function UsageRow(props: Props) {
  const [isExpanded, setIsExpanded] = useState(false)
  const styles = USAGE_ROW_STYLES[props.level]

  return (
    <>
      <tr className="border-t border-line">
        <th scope="row" className={cn('pr-3 text-left font-normal', styles.indent)}>
          {props.children ? (
            <button
              type="button"
              aria-expanded={isExpanded}
              className={cn(
                'flex min-h-12 w-full cursor-pointer items-center gap-2.5 py-2 text-left',
                styles.label,
              )}
              onClick={() => setIsExpanded(!isExpanded)}
            >
              <ChevronDown
                aria-hidden
                className={cn(
                  'size-4.5 shrink-0 text-soft transition-transform',
                  !isExpanded && '-rotate-90',
                )}
              />
              {props.label}
            </button>
          ) : (
            <div className={cn('py-2.5 pl-7', styles.label)}>{props.label}</div>
          )}
        </th>
        <td className="px-3 text-right font-semibold whitespace-nowrap tabular-nums">
          {props.usage.calls.toLocaleString('en')}
        </td>
        <td className="pr-4 pl-3 text-right text-sm whitespace-nowrap text-soft max-sm:hidden desk:pr-5">
          {props.usage.lastCalledOn && (
            <LocalizedDate date={parseISO(props.usage.lastCalledOn)} format="date" />
          )}
        </td>
      </tr>
      {isExpanded ? props.children : null}
    </>
  )
}
