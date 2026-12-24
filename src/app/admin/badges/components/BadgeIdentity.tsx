import { type BadgeData } from '@/app/admin/badges/AdminBadgesClientPage'

interface Props {
  badge: BadgeData
}

export function BadgeIdentity(props: Props) {
  return (
    <div className="flex items-center gap-3">
      <div
        className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold"
        style={{ backgroundColor: props.badge.color }}
      >
        {props.badge.icon || props.badge.name.charAt(0).toUpperCase()}
      </div>
      <div>
        <div className="text-sm font-medium text-gray-900 dark:text-white">{props.badge.name}</div>
        <div className="text-xs text-gray-500 dark:text-gray-400">{props.badge.color}</div>
      </div>
    </div>
  )
}
