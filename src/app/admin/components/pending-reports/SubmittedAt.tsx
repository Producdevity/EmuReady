import { Tooltip, TooltipTrigger, LocalizedDate, TooltipContent } from '@/components/ui'

interface Props {
  date: Date
}

export function SubmittedAt(props: Props) {
  return (
    <Tooltip>
      <TooltipTrigger>
        <span className="cursor-help">
          <LocalizedDate date={props.date} format="timeAgo" />
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <LocalizedDate date={props.date} format="dateTime" />
      </TooltipContent>
    </Tooltip>
  )
}
