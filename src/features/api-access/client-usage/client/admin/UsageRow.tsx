import { parseISO } from 'date-fns'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { type PropsWithChildren, useState } from 'react'
import { formatters, getLocale } from '@/utils/date'
import { USAGE_ROW_STYLES, type UsageLevel } from './usage-row.styles'

const CELL_CLASS_NAME =
  'px-4 py-2 text-right text-sm whitespace-nowrap text-gray-600 dark:text-gray-400'

interface Props extends PropsWithChildren {
  label: string
  level: UsageLevel
  usage: { calls: number; lastCalledOn: string | null }
}

export function UsageRow(props: Props) {
  const [isExpanded, setIsExpanded] = useState(false)
  const Icon = isExpanded ? ChevronDown : ChevronRight
  const styles = USAGE_ROW_STYLES[props.level]

  return (
    <>
      <tr className={styles.row}>
        <th scope="row" className={`min-w-60 py-2 pr-4 text-left font-normal ${styles.indent}`}>
          {props.children ? (
            <button
              type="button"
              aria-expanded={isExpanded}
              className={`flex items-center gap-2 text-left ${styles.label}`}
              onClick={() => setIsExpanded(!isExpanded)}
            >
              <Icon className="size-4 shrink-0 text-gray-500" aria-hidden />
              {props.label}
            </button>
          ) : (
            <div className={styles.label}>{props.label}</div>
          )}
        </th>
        <td className={CELL_CLASS_NAME}>{props.usage.calls.toLocaleString()}</td>
        <td className={CELL_CLASS_NAME}>
          {props.usage.lastCalledOn
            ? formatters.date(parseISO(props.usage.lastCalledOn), getLocale())
            : null}
        </td>
      </tr>
      {isExpanded ? props.children : null}
    </>
  )
}
