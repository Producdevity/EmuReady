import { cn } from '@/lib/utils'
import { getBadgeColor } from '@/utils/badge-colors'

interface Props {
  name: string
  color: string
  icon?: string | null
  className?: string
}

/** The letter of a badge on its color, as it stands next to the name of a user. */
export function BadgeDot(props: Props) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-10.5 shrink-0 place-items-center rounded-full font-semibold text-on-fill',
        props.className,
      )}
      style={{ backgroundColor: getBadgeColor(props.color) }}
    >
      {props.icon?.charAt(0) || props.name.charAt(0).toUpperCase()}
    </span>
  )
}
