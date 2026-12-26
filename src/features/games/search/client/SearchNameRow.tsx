import { type ReactNode } from 'react'
import { formatCountLabel } from '@/utils/text'

interface Props {
  picture?: ReactNode
  name: string
  detail?: string | null
  reportCount: number
}

/** A device or an emulator among the search results. */
export function SearchNameRow(props: Props) {
  return (
    <>
      {props.picture}
      <span className="min-w-0 flex-1 large-text:min-w-1/2">
        <span className="line-clamp-2 leading-5 font-semibold">{props.name}</span>
        {props.detail && (
          <span className="block truncate text-sm leading-5 text-soft">{props.detail}</span>
        )}
      </span>
      <span className="shrink-0 text-sm text-soft">
        {props.reportCount > 0 ? formatCountLabel('report', props.reportCount) : 'No reports yet'}
      </span>
    </>
  )
}
