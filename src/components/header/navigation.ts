export const navigationItems = [
  { href: '/games', label: 'Games' },
  { href: '/listings', label: 'Handheld Reports' },
  { href: '/pc-listings', label: 'PC Reports' },
  { href: '/devices', label: 'Devices' },
  { href: '/emulators', label: 'Emulators' },
]

export function isCurrentPage(href: string, pathname: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}
