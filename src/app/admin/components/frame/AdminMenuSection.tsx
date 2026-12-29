import { ChevronDown } from 'lucide-react'
import { useId } from 'react'
import {
  type AdminCountKey,
  type AdminMenuGroup,
  type AdminMenuItem,
} from '@/app/admin/config/menu'
import { cn } from '@/lib/utils'
import { AdminMenuLink } from './AdminMenuLink'

interface Props {
  group: AdminMenuGroup
  isOpen: boolean
  onToggle: () => void
  activeItem: AdminMenuItem | undefined
  counts: Partial<Record<AdminCountKey, number>>
  onNavigate?: () => void
}

export function AdminMenuSection(props: Props) {
  const listId = useId()

  return (
    <div>
      <button
        type="button"
        aria-expanded={props.isOpen}
        aria-controls={listId}
        onClick={props.onToggle}
        className="mt-1 flex min-h-10 w-full cursor-pointer items-center justify-between rounded-xl px-3 text-left text-sm font-medium text-soft hover:text-ink"
      >
        {props.group.label}
        <ChevronDown aria-hidden className={cn('size-4', props.isOpen && 'rotate-180')} />
      </button>
      <ul id={listId} hidden={!props.isOpen}>
        {props.group.items.map((item) => (
          <li key={item.href}>
            <AdminMenuLink
              href={item.href}
              label={item.label}
              icon={item.icon}
              count={item.countKey && props.counts[item.countKey]}
              isActive={item === props.activeItem}
              onNavigate={props.onNavigate}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}
