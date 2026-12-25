import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Props {
  aside: ReactNode
  /** Keeps the aside at the bottom of the screen on a phone. */
  isAsideAtBottom?: boolean
  children: ReactNode
}

/** The aside stays in view next to a long column, and follows it on a phone. */
export function AsideLayout(props: Props) {
  return (
    <div className="grid items-start gap-x-7 gap-y-6 desk:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_25rem]">
      <div className={cn('min-w-0 space-y-4', props.isAsideAtBottom && 'max-desk:**:scroll-mb-40')}>
        {props.children}
      </div>
      <div
        className={cn(
          'min-w-0 scrollbar-hide desk:sticky desk:top-[calc(var(--header-height)+1rem)] desk:-m-4 desk:max-h-[calc(100dvh-var(--header-height)-1rem)] desk:overflow-y-auto desk:p-4',
          props.isAsideAtBottom && 'max-desk:sticky max-desk:bottom-0 max-desk:z-10',
        )}
      >
        {props.aside}
      </div>
    </div>
  )
}
