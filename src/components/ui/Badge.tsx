import { type PropsWithChildren } from 'react'
import { cn } from '@/lib/utils'

/** What a state means for the user. */
export type BadgeState = 'good' | 'waiting' | 'bad' | 'off'

const DOTS: Record<BadgeState, string> = {
  good: 'before:bg-rating-perfect',
  waiting: 'before:bg-rating-poor',
  bad: 'before:bg-rating-intro',
  off: 'before:bg-control-edge',
}

interface Props extends PropsWithChildren {
  /** Shows a dot. A label, which names something that is not a state, has none. */
  state?: BadgeState
  className?: string
}

/** Lies flat in a sunken panel. */
export function Badge(props: Props) {
  return (
    <span
      className={cn(
        'inline-flex min-h-7 items-center gap-1.75 rounded-full bg-well px-3 py-0.5 align-middle text-[0.84375rem] font-semibold text-ink shadow-sunken contrast-line in-[.shadow-sunken]:bg-ink/7 in-[.shadow-sunken]:shadow-none [&_svg]:size-4 [&_svg]:shrink-0',
        props.state &&
          'pl-2.25 before:size-2.75 before:shrink-0 before:rounded-full before:content-[""]',
        props.state && DOTS[props.state],
        props.className,
      )}
    >
      {props.children}
    </span>
  )
}
