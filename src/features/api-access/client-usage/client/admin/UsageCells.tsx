import { parseISO } from 'date-fns'
import { formatters, getLocale } from '@/utils/date'

const CELL_CLASS_NAME =
  'px-4 py-2 text-right text-sm whitespace-nowrap text-gray-600 dark:text-gray-400'

interface Props {
  calls: number
  lastCalledOn: string | null
}

export function UsageCells(props: Props) {
  return (
    <>
      <td className={CELL_CLASS_NAME}>{props.calls.toLocaleString()}</td>
      <td className={CELL_CLASS_NAME}>
        {props.lastCalledOn ? formatters.date(parseISO(props.lastCalledOn), getLocale()) : null}
      </td>
    </>
  )
}
