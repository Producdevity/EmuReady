import { cn } from '@/lib/utils'
import { getBadgeColor } from '@/utils/badge-colors'

interface Props {
  name: string
  color: string
  icon?: string | null
  description?: string | null
  size?: 'sm' | 'md'
}

const sizeConfig = {
  sm: { circle: 'w-4 h-4 text-[10px]', text: 'text-xs' },
  md: { circle: 'w-5 h-5 text-[11px]', text: 'text-xs' },
} as const

export function UserBadgeItem(props: Props) {
  const size = props.size ?? 'sm'
  const config = sizeConfig[size]

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full bg-well py-1 pr-2.5 pl-1.5',
        size === 'md' && 'gap-2 pr-3',
      )}
      title={props.description || props.name}
    >
      <div
        className={cn(
          'rounded-full flex items-center justify-center text-on-fill font-bold',
          config.circle,
        )}
        style={{ backgroundColor: getBadgeColor(props.color) }}
      >
        {props.icon?.charAt(0) || props.name.charAt(0).toUpperCase()}
      </div>
      <span className={cn('font-medium text-soft', config.text)}>{props.name}</span>
    </div>
  )
}
