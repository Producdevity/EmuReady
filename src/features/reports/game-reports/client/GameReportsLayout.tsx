import { type ReactNode } from 'react'

interface Props {
  tabs: ReactNode
  overview: ReactNode
  filters: ReactNode
  results: ReactNode
}

export function GameReportsLayout(props: Props) {
  return (
    <div className="grid items-start gap-x-9 gap-y-6 @min-[56rem]:grid-cols-[20.75rem_minmax(0,1fr)]">
      <div className="min-w-0 space-y-4">
        {props.tabs}
        {props.overview}
        {props.filters}
      </div>
      {props.results}
    </div>
  )
}
