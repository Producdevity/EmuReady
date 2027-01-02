import { describe, expect, it } from 'vitest'
import { buildGamesSearchQuery } from '@/server/igdb'
import {
  getIGDBPlatformId,
  getPlatformId,
  systemNameToPlatformKey,
} from './system-platform-mapping'

describe('Nintendo Switch platform mappings', () => {
  it('maps the Switch 2 key to its own platform for game search', () => {
    const platformId = getIGDBPlatformId({ key: 'nintendo_switch_2', name: 'Nintendo Switch 2' })

    expect(platformId).toBe(508)
    expect(
      buildGamesSearchQuery({
        query: 'Mario Kart World',
        platformId,
        limit: 10,
        includeAllCategories: false,
      }),
    ).toContain('platforms = [508]')
  })

  it.each(['Nintendo Switch 2', ' Switch 2 '])('recognizes %s without a key', (name) => {
    expect(systemNameToPlatformKey(name)).toBe('nintendo_switch_2')
    expect(getIGDBPlatformId({ name, key: null })).toBe(508)
  })

  it('keeps original Switch searches separate', () => {
    expect(getIGDBPlatformId('Nintendo Switch')).toBe(130)
  })

  it('maps the existing Apple iOS system used by touchHLE', () => {
    expect(getIGDBPlatformId({ key: 'apple_ios', name: 'Apple iOS' })).toBe(39)
  })
})

describe('requested mobile and fantasy-console platforms', () => {
  it.each(['Windows Phone', 'Microsoft Windows Phone', 'Windows Phone 8.1'])(
    'keeps %s separate from desktop Windows',
    (name) => {
      expect(getIGDBPlatformId(name)).toBe(74)
      expect(getIGDBPlatformId({ key: 'microsoft_windows_phone', name })).toBe(74)
      expect(
        buildGamesSearchQuery({
          query: 'Halo: Spartan Assault',
          platformId: getIGDBPlatformId(name),
          limit: 10,
          includeAllCategories: false,
        }),
      ).toContain('platforms = [74]')
    },
  )

  it.each(['PICO-8', 'PICO 8', 'PICO8'])(
    'recognizes %s without assigning an unrelated provider platform',
    (name) => {
      expect(systemNameToPlatformKey(name)).toBe('pico_8')
      expect(getIGDBPlatformId(name)).toBeNull()
      expect(getIGDBPlatformId({ key: 'pico_8', name })).toBeNull()
    },
  )

  it('knows the Nintendo 64 by its key and its name', () => {
    expect(getIGDBPlatformId({ key: 'nintendo_64', name: 'Nintendo 64' })).toBe(4)
    expect(getPlatformId('tgdb', 'nintendo_64')).toBe(3)
    expect(systemNameToPlatformKey('Nintendo 64')).toBe('nintendo_64')
  })

  it('retains desktop Windows provider mappings', () => {
    expect(getIGDBPlatformId('Microsoft Windows')).toBe(6)
  })
})

describe('older consoles', () => {
  it.each([
    ['Nintendo Entertainment System', 'nintendo_nes', 18, 7],
    ['Super Nintendo Entertainment System', 'nintendo_snes', 19, 6],
    ['Nintendo Game Boy', 'nintendo_gameboy', 33, 4],
    ['Nintendo Game Boy Color', 'nintendo_gameboy_color', 22, 41],
    ['Nintendo Game Boy Advance', 'nintendo_gameboy_advance', 24, 5],
    ['Sega Genesis', 'sega_genesis', 29, 18],
    ['Sega Master System', 'sega_master_system', 64, 35],
    ['Sega Game Gear', 'sega_game_gear', 35, 20],
    ['Sega CD', 'sega_cd', 78, 21],
    ['Sega 32X', 'sega_32x', 30, 33],
    ['NEC TurboGrafx-16', 'nec_turbografx_16', 86, 34],
    ['SNK Neo Geo', 'snk_neo_geo', 80, 24],
  ])('searches %s on its own platform', (name, key, igdb, tgdb) => {
    expect(systemNameToPlatformKey(name)).toBe(key)
    expect(getIGDBPlatformId({ key, name })).toBe(igdb)
    expect(getPlatformId('tgdb', key)).toBe(tgdb)
  })

  it('does not take the PC Engine for a PC', () => {
    expect(systemNameToPlatformKey('PC Engine')).toBe('nec_turbografx_16')
  })

  it.each(['Neo Geo Pocket Color', 'Neo Geo CD'])('keeps %s apart from the Neo Geo', (name) => {
    expect(systemNameToPlatformKey(name)).toBeNull()
  })
})

it.each([null, undefined, '', 'unknown_system', 'toString'])(
  'has no provider platform for the system key %j',
  (key) => {
    expect(getPlatformId('tgdb', key)).toBeNull()
  },
)
