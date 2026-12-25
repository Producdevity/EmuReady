'use client'

import { cn } from '@/lib/utils'
import { toggleStyles } from './toggle-styles'

const { track, thumb, sizes } = toggleStyles

interface Props {
  checked: boolean | 'mixed'
  /** A mixed one turns everything on. */
  onChange: (checked: boolean) => void
  'aria-labelledby': string
  'aria-describedby'?: string
}

/** One switch for several settings. A checkbox to screen readers, as a switch cannot be mixed. */
export function MixedToggle(props: Props) {
  const isMixed = props.checked === 'mixed'
  const state = isMixed ? 'mixed' : props.checked ? 'checked' : 'unchecked'

  return (
    <span data-state={state} className={cn(track, sizes.md.track)}>
      <input
        type="checkbox"
        ref={(input) => {
          if (input) input.indeterminate = isMixed
        }}
        checked={props.checked === true}
        onChange={(event) => props.onChange(event.target.checked)}
        aria-labelledby={props['aria-labelledby']}
        aria-describedby={props['aria-describedby']}
        className="absolute inset-0 z-1 cursor-pointer appearance-none rounded-full"
      />
      <span data-state={state} className={cn(thumb, sizes.md.thumb)}>
        {isMixed && <span className="h-0.75 w-3 rounded-full bg-fill" />}
      </span>
    </span>
  )
}
