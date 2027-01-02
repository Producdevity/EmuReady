import { isIncludedIn, keys } from 'remeda'
import { PLATFORM_MAPPINGS, type PlatformKey, type PlatformMappings } from '@/data/constants'

const PLATFORM_KEYS = keys(PLATFORM_MAPPINGS.igdb)

export function getPlatformId(
  provider: keyof PlatformMappings,
  systemKey: string | null | undefined,
): number | null {
  return isIncludedIn(systemKey, PLATFORM_KEYS) ? PLATFORM_MAPPINGS[provider][systemKey] : null
}

export function systemNameToPlatformKey(systemName: string): PlatformKey | null {
  const normalized = systemName.toLowerCase().trim()

  if (normalized === 'ios' || normalized === 'apple ios' || normalized === 'iphone os') {
    return 'apple_ios'
  }

  if (normalized.includes('windows phone')) {
    return 'microsoft_windows_phone'
  }
  if (normalized === 'pico-8' || normalized === 'pico 8' || normalized === 'pico8') {
    return 'pico_8'
  }

  if (normalized.includes('turbografx-16') || normalized === 'pc engine') {
    return 'nec_turbografx_16'
  }

  if (normalized.includes('windows') || normalized.includes('pc') || normalized === 'win') {
    return 'microsoft_windows'
  }

  if (
    normalized.includes('xbox series') ||
    normalized.includes('series x') ||
    normalized.includes('series s')
  ) {
    return 'microsoft_xbox_series_x'
  }
  if (normalized.includes('xbox one')) {
    return 'microsoft_xbox_one'
  }
  if (normalized.includes('xbox 360')) {
    return 'microsoft_xbox_360'
  }
  if (normalized === 'xbox' || normalized.includes('original xbox')) {
    return 'microsoft_xbox'
  }

  if (normalized.includes('switch 2')) {
    return 'nintendo_switch_2'
  }
  if (normalized.includes('switch')) {
    return 'nintendo_switch'
  }
  if (normalized.includes('wii u') || normalized.includes('wiiu')) {
    return 'nintendo_wii_u'
  }
  if (normalized === 'wii' || normalized.includes('nintendo wii')) {
    return 'nintendo_wii'
  }
  if (normalized.includes('3ds') || normalized.includes('nintendo 3ds')) {
    return 'nintendo_3ds'
  }
  if (normalized.includes('nintendo ds') || normalized === 'nds' || normalized === 'ds') {
    return 'nintendo_ds'
  }
  if (normalized.includes('gamecube') || normalized === 'gcn' || normalized === 'ngc') {
    return 'nintendo_gamecube'
  }
  if (normalized.includes('nintendo 64') || normalized === 'n64') {
    return 'nintendo_64'
  }
  if (
    normalized.includes('super nintendo') ||
    normalized === 'snes' ||
    normalized.includes('super famicom')
  ) {
    return 'nintendo_snes'
  }
  if (
    normalized.includes('nintendo entertainment') ||
    normalized === 'nes' ||
    normalized.includes('famicom')
  ) {
    return 'nintendo_nes'
  }
  if (normalized.includes('game boy advance') || normalized === 'gba') {
    return 'nintendo_gameboy_advance'
  }
  if (normalized.includes('game boy color') || normalized === 'gbc') {
    return 'nintendo_gameboy_color'
  }
  if (normalized.includes('game boy') || normalized === 'gb' || normalized === 'gameboy') {
    return 'nintendo_gameboy'
  }

  if (normalized.includes('playstation 5') || normalized.includes('ps5')) {
    return 'sony_playstation_5'
  }
  if (normalized.includes('playstation 4') || normalized.includes('ps4')) {
    return 'sony_playstation_4'
  }
  if (normalized.includes('playstation 3') || normalized.includes('ps3')) {
    return 'sony_playstation_3'
  }
  if (normalized.includes('playstation 2') || normalized.includes('ps2')) {
    return 'sony_playstation_2'
  }
  if (
    normalized.includes('playstation vita') ||
    normalized.includes('ps vita') ||
    normalized.includes('psvita')
  ) {
    return 'sony_playstation_vita'
  }
  if (normalized.includes('psp') || normalized.includes('playstation portable')) {
    return 'sony_playstation_portable'
  }
  if (
    normalized === 'playstation' ||
    normalized === 'ps1' ||
    normalized === 'psx' ||
    normalized === 'psone'
  ) {
    return 'sony_playstation'
  }

  if (normalized.includes('dreamcast')) {
    return 'sega_dreamcast'
  }
  if (normalized.includes('saturn')) {
    return 'sega_saturn'
  }
  if (normalized.includes('genesis') || normalized.includes('mega drive')) {
    return 'sega_genesis'
  }
  if (normalized.includes('game gear') || normalized === 'gg') {
    return 'sega_game_gear'
  }
  if (normalized.includes('master system')) {
    return 'sega_master_system'
  }
  if (normalized === 'sega cd' || normalized === 'mega-cd' || normalized === 'sega mega-cd') {
    return 'sega_cd'
  }
  if (normalized.includes('32x')) {
    return 'sega_32x'
  }

  if (normalized === 'neo geo' || normalized === 'snk neo geo') {
    return 'snk_neo_geo'
  }

  return null
}

export function getIGDBPlatformId(
  systemOrName: string | { key?: string | null; name: string },
): number | null {
  if (typeof systemOrName === 'object' && systemOrName.key) {
    return getPlatformId('igdb', systemOrName.key)
  }

  const systemName = typeof systemOrName === 'string' ? systemOrName : systemOrName.name
  return getPlatformId('igdb', systemNameToPlatformKey(systemName))
}
