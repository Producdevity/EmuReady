import { cn } from '@/lib/utils'

export type ChoiceSize = 'sm' | 'md'

export const choiceBarClassName =
  'inline-grid max-w-full auto-cols-[minmax(max-content,1fr)] grid-flow-col scrollbar-hide overflow-x-auto rounded-full bg-well p-1 shadow-sunken contrast-line large-text:w-full large-text:rounded-track large-text:auto-cols-fr large-text:grid-flow-row'

const itemSizes: Record<ChoiceSize, string> = {
  sm: 'h-8 px-3 text-sm pointer-coarse:h-9.5',
  md: 'h-9.5 px-3 text-[0.9375rem] desk:px-4',
}

/** Leaves the focus outline to the caller: a radio takes the focus inside its label. */
export function getChoiceItemClassName(isSelected: boolean, size: ChoiceSize = 'md') {
  return cn(
    'relative isolate flex touch-area cursor-pointer items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-colors duration-200 large-text:h-auto large-text:rounded-[0.9375rem] large-text:min-h-9.5 large-text:whitespace-normal',
    itemSizes[size],
    isSelected ? 'text-accent' : 'text-soft hover:text-ink',
  )
}
