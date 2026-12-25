'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { choiceBarClassName, getChoiceItemClassName } from '@/components/ui/choice-bar'
import { trackEvent } from '@/lib/analytics'
import { cn } from '@/lib/utils'
import { isCurrentPage, navigationItems } from './navigation'

export function HeaderNav() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Main"
      className={cn(choiceBarClassName, 'shrink-0 auto-cols-max max-desk:hidden')}
    >
      {navigationItems.map((item) => {
        const isCurrent = isCurrentPage(item.href, pathname)

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isCurrent ? 'page' : undefined}
            onClick={() =>
              trackEvent('navigation_click', { menu_item: item.label, nav_location: 'main_nav' })
            }
            className={cn(
              getChoiceItemClassName(isCurrent),
              'desk:px-2.5 xl:px-3 min-[84rem]:px-4',
              'focus-visible:-outline-offset-3',
              isCurrent && 'bg-knob-face shadow-low',
            )}
          >
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
