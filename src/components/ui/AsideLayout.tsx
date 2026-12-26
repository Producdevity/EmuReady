import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

const LAYOUTS = {
  desk: {
    grid: 'desk:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_25rem]',
    aside:
      'desk:sticky desk:top-[calc(var(--header-height)+1rem)] desk:-m-4 desk:max-h-[calc(100dvh-var(--header-height)-1rem)] desk:overflow-y-auto desk:p-4',
  },
  xl: {
    grid: 'xl:grid-cols-[minmax(0,1fr)_25rem]',
    aside:
      'xl:sticky xl:top-[calc(var(--header-height)+1rem)] xl:-m-4 xl:max-h-[calc(100dvh-var(--header-height)-1rem)] xl:overflow-y-auto xl:p-4',
  },
}

interface Props {
  aside: ReactNode
  /** Keeps the aside at the bottom of the screen on a phone. */
  isAsideAtBottom?: boolean
  /** The width from which both stand side by side. Next to a page menu it has to be `xl`. */
  from?: keyof typeof LAYOUTS
  children: ReactNode
}

/** The aside stays in view next to a long column, and follows it on a phone. */
export function AsideLayout(props: Props) {
  const layout = LAYOUTS[props.from ?? 'desk']

  return (
    <div className={cn('grid grid-cols-1 items-start gap-x-7 gap-y-6', layout.grid)}>
      <div className={cn('min-w-0 space-y-4', props.isAsideAtBottom && 'max-desk:**:scroll-mb-40')}>
        {props.children}
      </div>
      <div
        className={cn(
          'min-w-0 scrollbar-hide',
          layout.aside,
          props.isAsideAtBottom && 'max-desk:sticky max-desk:bottom-0 max-desk:z-10',
        )}
      >
        {props.aside}
      </div>
    </div>
  )
}
