import { type DateFormat } from '@/utils/date'
import { LocalizedDate } from './LocalizedDate'
import { Tooltip } from './Tooltip/Tooltip'
import { TooltipContent } from './Tooltip/TooltipContent'
import { TooltipTrigger } from './Tooltip/TooltipTrigger'

interface Props {
  date: Date
  format: DateFormat
}

/** A date that shows its time on hover and focus. */
export function ExactDate(props: Props) {
  return (
    <Tooltip>
      <TooltipTrigger className="cursor-default text-left">
        <LocalizedDate {...props} />
      </TooltipTrigger>
      <TooltipContent>
        <LocalizedDate date={props.date} format="dateTime" />
      </TooltipContent>
    </Tooltip>
  )
}
