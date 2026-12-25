import { ChevronRight, type LucideIcon } from 'lucide-react'
import { ListRow } from '@/components/ui'
import { trackEvent } from '@/lib/analytics'

interface Props {
  href: string
  /** The name in the analytics event. */
  menuItem: string
  icon: LucideIcon
  label: string
  isSelected?: boolean
  /** Shown on phones, where the menu is a page of its own. */
  detail?: string
  count?: number
  /** Things that wait for an answer. */
  openCount?: number
}

export function ProfileMenuRow(props: Props) {
  return (
    <ListRow
      href={props.href}
      onClick={() =>
        trackEvent('navigation_click', { menu_item: props.menuItem, nav_location: 'profile_tabs' })
      }
      isSelected={props.isSelected}
      leading={<props.icon aria-hidden className="size-5 shrink-0" />}
      title={props.label}
      detail={props.detail && <span className="desk:hidden">{props.detail}</span>}
      trailing={
        <>
          {props.count !== undefined && (
            <span className="text-soft tabular-nums">{props.count.toLocaleString('en')}</span>
          )}
          {Boolean(props.openCount) && (
            <span className="grid h-5.5 min-w-5.5 place-items-center rounded-full bg-fill px-1.5 text-xs font-semibold text-on-fill tabular-nums max-desk:hidden">
              {props.openCount}
              <span className="sr-only"> friend requests</span>
            </span>
          )}
          <ChevronRight aria-hidden className="size-5 shrink-0 desk:hidden" />
        </>
      }
    />
  )
}
