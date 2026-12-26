import { ChevronRight } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { ListRow } from '@/components/ui'
import { trackEvent } from '@/lib/analytics'
import { isCurrentItem, type NavigationItem } from './navigation'

interface Props {
  item: NavigationItem
  onOpen: () => void
}

export function MenuLink(props: Props) {
  const { item } = props
  const pathname = usePathname()

  return (
    <ListRow
      title={item.label}
      href={item.href}
      isSelected={isCurrentItem(item, pathname)}
      trailing={<ChevronRight aria-hidden className="size-5 text-soft" />}
      onClick={() => {
        trackEvent('navigation_click', { menu_item: item.label, nav_location: 'main_nav' })
        props.onOpen()
      }}
    />
  )
}
