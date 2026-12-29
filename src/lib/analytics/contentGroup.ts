const EXACT_GROUPS: Record<string, string> = {
  '/': 'home',
  '/games': 'game_list',
  '/games/new': 'game_create',
  '/listings': 'handheld_report_list',
  '/listings/new': 'handheld_report_create',
  '/pc-listings': 'pc_report_list',
  '/pc-listings/new': 'pc_report_create',
  '/emulators': 'emulator_list',
  '/devices': 'device_list',
  '/profile': 'profile',
  '/downloads': 'downloads',
  '/notifications': 'notifications',
  '/feed': 'feed',
  '/privacy': 'legal',
  '/terms': 'legal',
}

const PREFIX_GROUPS: [prefix: string, group: string][] = [
  ['/games/', 'game_detail'],
  ['/listings/', 'handheld_report_detail'],
  ['/pc-listings/', 'pc_report_detail'],
  ['/emulators/', 'emulator_detail'],
  ['/devices/', 'device_detail'],
  ['/users/', 'user_profile'],
  ['/admin', 'admin'],
  ['/account', 'account'],
  ['/docs', 'docs'],
  ['/sign-in', 'auth'],
  ['/sign-up', 'auth'],
]

export function getContentGroup(pathname: string): string {
  const exact = EXACT_GROUPS[pathname]
  if (exact) return exact
  const match = PREFIX_GROUPS.find(([prefix]) => pathname.startsWith(prefix))
  return match ? match[1] : 'other'
}
