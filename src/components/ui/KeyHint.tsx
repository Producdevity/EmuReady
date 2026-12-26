import { cn } from '@/lib/utils'

interface Props {
  /** The key as written on a keyboard. Screen readers get it from `aria-keyshortcuts`. */
  name: string
  className?: string
}

export function KeyHint(props: Props) {
  return (
    <kbd
      aria-hidden
      className={cn(
        'inline-grid h-5 min-w-5 place-items-center rounded-tag bg-current/12 px-1 font-sans text-xs font-semibold max-desk:hidden',
        props.className,
      )}
    >
      <span>{props.name}</span>
    </kbd>
  )
}
