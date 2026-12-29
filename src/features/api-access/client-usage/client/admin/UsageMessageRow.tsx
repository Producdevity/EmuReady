import { cn } from '@/lib/utils'
import { USAGE_ROW_STYLES, type UsageLevel } from './usage-row.styles'

interface Props {
  level: UsageLevel
  message: string
}

export function UsageMessageRow(props: Props) {
  return (
    <tr className="border-t border-line">
      <td
        colSpan={3}
        className={cn('py-3 pr-4 text-sm text-soft', USAGE_ROW_STYLES[props.level].indent)}
      >
        {props.message}
      </td>
    </tr>
  )
}
