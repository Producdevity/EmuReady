import { Button } from '@/components/ui'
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
  const styles = USAGE_ROW_STYLES[props.level]

  return (
    <tr className={styles.row}>
      <td
        colSpan={3}
        className={`py-2 pr-4 text-sm text-gray-500 dark:text-gray-400 ${styles.indent}`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <output>{`Showing ${props.shown.toLocaleString()} of ${props.total.toLocaleString()} ${props.noun}`}</output>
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
