import { type ReactNode } from 'react'
import { Checkbox } from '@/components/ui'
import { cn } from '@/lib/utils'

export interface SplitListRowContent {
  title: string
  detail?: ReactNode
  leading?: ReactNode
  trailing?: ReactNode
  /** What went wrong with this entry. */
  problem?: string
}

interface Props extends SplitListRowContent {
  isOpen: boolean
  onOpen: () => void
  /** The entry was handled and its row closes. */
  isLeaving?: boolean
  isSelected?: boolean
  onSelect?: (isSelected: boolean) => void
}

export function SplitListRow(props: Props) {
  const { onSelect } = props

  return (
    <li
      inert={props.isLeaving}
      className={cn(
        'flex min-h-16 items-center pr-4 first:rounded-t-[inherit] last:rounded-b-[inherit] desk:pr-5',
        props.isOpen ? 'desk:bg-accent/10' : 'hover:bg-accent/5',
        props.isLeaving && 'overflow-hidden motion-safe:animate-row-leave',
      )}
    >
      {onSelect && (
        <span className="pl-4 desk:pl-5">
          <Checkbox
            aria-label={`Select ${props.title}`}
            checked={props.isSelected}
            onChange={(event) => onSelect(event.target.checked)}
          />
        </span>
      )}
      <button
        type="button"
        onClick={props.onOpen}
        aria-pressed={props.isOpen}
        className={cn(
          'flex min-h-16 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2.5 pr-3 text-left',
          onSelect ? 'pl-3' : 'rounded-[inherit] pl-4 desk:pl-5',
        )}
      >
        {props.leading}
        <span className="min-w-0 flex-1">
          <span
            className={cn('block font-semibold wrap-anywhere', props.isOpen && 'desk:text-accent')}
          >
            {props.title}
          </span>
          {props.detail && (
            <span className="block text-sm wrap-anywhere text-soft">{props.detail}</span>
          )}
          {props.problem && (
            <span className="block text-sm font-semibold text-danger">{props.problem}</span>
          )}
        </span>
      </button>
      {props.trailing && <span className="flex shrink-0 items-center gap-2">{props.trailing}</span>}
    </li>
  )
}
