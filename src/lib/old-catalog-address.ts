const DETAIL_PARAMS: Record<string, string> = {
  '/emulators': 'emulatorId',
  '/devices': 'deviceId',
}

/** Where an address leads that opened an emulator, a device or a chip by its ID in a list. */
export function getCatalogRedirect(pathname: string, params: URLSearchParams): string | null {
  const detailParam = DETAIL_PARAMS[pathname]
  const id = detailParam && params.get(detailParam)
  if (id) return `${pathname}/${encodeURIComponent(id)}`

  const chipId = pathname === '/devices' && params.get('socId')
  return chipId ? `/devices?${new URLSearchParams({ chip: chipId })}` : null
}
