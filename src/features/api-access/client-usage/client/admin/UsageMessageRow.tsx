import { USAGE_ROW_STYLES, type UsageLevel } from './usage-row.styles'

interface Props {
  level: UsageLevel
  message: string
}

export function UsageMessageRow(props: Props) {
  const styles = USAGE_ROW_STYLES[props.level]

  return (
    <tr className={styles.row}>
      <td
        colSpan={3}
        className={`py-2 pr-4 text-sm text-gray-500 dark:text-gray-400 ${styles.indent}`}
      >
        {props.message}
      </td>
    </tr>
  )
}
