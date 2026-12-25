import { Button } from '@/components/ui'
import { cn } from '@/lib/utils'
import { USAGE_ROW_STYLES, type UsageLevel } from './usage-row.styles'

interface Props {
  level: UsageLevel
  noun: string
  shown: number
  total: number
  canShowMore: boolean
  isLoading: boolean
  onShowMore: () => void
}

export function UsageLimitRow(props: Props) {
  return (
    <tr className="border-t border-line">
      <td
        colSpan={3}
        className={cn('py-3 pr-4 text-sm text-soft', USAGE_ROW_STYLES[props.level].indent)}
      >
        <div className="flex flex-wrap items-center gap-3">
          <output>{`Showing ${props.shown.toLocaleString('en')} of ${props.total.toLocaleString('en')} ${props.noun}`}</output>
          {props.canShowMore ? (
            <Button
              size="sm"
              variant="secondary"
              aria-label={`Show more ${props.noun}`}
              isLoading={props.isLoading}
              onClick={props.onShowMore}
            >
              Show more
            </Button>
          ) : null}
        </div>
      </td>
    </tr>
  )
}
