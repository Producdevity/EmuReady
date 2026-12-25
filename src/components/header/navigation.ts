export interface NavigationItem {
  href: string
  label: string
  /** Other addresses of the same section. */
  otherHrefs?: string[]
}

export const navigationItems: NavigationItem[] = [
  { href: '/games', label: 'Games' },
  { href: '/listings', label: 'Reports', otherHrefs: ['/pc-listings'] },
  { href: '/devices', label: 'Devices' },
  { href: '/emulators', label: 'Emulators' },
]

export function isCurrentItem(item: NavigationItem, pathname: string) {
  return [item.href, ...(item.otherHrefs ?? [])].some(
    (href) => pathname === href || pathname.startsWith(`${href}/`),
  )
}
