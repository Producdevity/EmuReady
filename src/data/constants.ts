import { ms } from '@/utils/time'

export const POLLING_INTERVALS = {
  SHORT: ms.minutes(1),
  LONG: ms.minutes(5),
  EXTRA_LONG: ms.minutes(10),
} as const

export const STALE_TIMES = {
  USER_ACTION: ms.seconds(30),
} as const

export const PAGINATION = {
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
  ADMIN_TABLE_LIMIT: 20,
  LARGE_BATCH_SIZE: 50,
  PUBLIC_DEFAULT_LIMIT: 10,
  PUBLIC_MAX_LIMIT: 100,
} as const

export const LOOKUP_PAGINATION = {
  DEFAULT_LIMIT: 50,
  MAX_LIMIT: 1000,
  AUTOCOMPLETE_LIMIT: 20,
} as const

export const CACHE_DURATIONS = {
  VERY_SHORT: ms.seconds(10),
  SHORT: ms.minutes(1),
  MEDIUM: ms.minutes(5),
  LONG: ms.minutes(15),
  EXTRA_LONG: ms.hours(1),
  LOOKUP: ms.hours(6),
  LOOKUP_GC: ms.hours(12),
  STATIC: ms.days(1),
  STATIC_GC: ms.days(2),
} as const

// A user can add this many more games than they have reports (handheld and PC), to encourage
// compatibility reports over game submissions. AUTHOR and above are exempt.
export const GAME_SUBMISSION_LIMITS = {
  BUFFER: 5,
} as const

/** The defaults allow more than an address gets without a key, which is up to 48,000 requests a day. */
export const API_KEY_LIMITS = {
  DEFAULT_MONTHLY: 1_500_000,
  DEFAULT_WEEKLY: 350_000,
  DEFAULT_BURST_PER_MINUTE: 300,
  USAGE_SERIES_LIMIT: 30,
} as const

export const UI_CONSTANTS = {
  MODAL_MAX_HEIGHT: '90vh',
  TOAST_DURATION: ms.seconds(5),
  DEBOUNCE_DELAY: 300,
} as const

export const HOME_PAGE_LIMITS = {
  REPORTS: 6,
  TRENDING_DEVICES: 6,
  TOP_CONTRIBUTORS: 6,
} as const

export const CHAR_LIMITS = {
  GAME_TITLE: 100,
  COMMENT: 2000,
  DESCRIPTION: 500,
  NOTES: 1000,
  BAN_NOTES: 500,
  URL: 2000,
} as const

export type PlatformKey =
  | 'apple_ios'
  | 'microsoft_windows'
  | 'microsoft_windows_phone'
  | 'microsoft_xbox'
  | 'microsoft_xbox_360'
  | 'microsoft_xbox_one'
  | 'microsoft_xbox_series_x'
  | 'nec_turbografx_16'
  | 'nintendo_3ds'
  | 'nintendo_ds'
  | 'nintendo_gamecube'
  | 'nintendo_gameboy'
  | 'nintendo_gameboy_advance'
  | 'nintendo_gameboy_color'
  | 'nintendo_64'
  | 'nintendo_nes'
  | 'nintendo_snes'
  | 'nintendo_switch'
  | 'nintendo_switch_2'
  | 'nintendo_wii'
  | 'nintendo_wii_u'
  | 'pico_8'
  | 'sega_32x'
  | 'sega_cd'
  | 'sega_dreamcast'
  | 'sega_game_gear'
  | 'sega_genesis'
  | 'sega_master_system'
  | 'sega_saturn'
  | 'snk_neo_geo'
  | 'sony_playstation'
  | 'sony_playstation_2'
  | 'sony_playstation_3'
  | 'sony_playstation_4'
  | 'sony_playstation_5'
  | 'sony_playstation_portable'
  | 'sony_playstation_vita'

export type PlatformMappings = Record<'tgdb' | 'igdb' | 'rawg', Record<PlatformKey, number | null>>

export const PLATFORM_MAPPINGS: PlatformMappings = {
  tgdb: {
    apple_ios: 4915,
    microsoft_windows: 1,
    microsoft_windows_phone: null,
    microsoft_xbox: 14,
    microsoft_xbox_360: 15,
    microsoft_xbox_one: 4920,
    microsoft_xbox_series_x: 4981,
    nec_turbografx_16: 34,
    nintendo_3ds: 4912,
    nintendo_ds: 8,
    nintendo_gamecube: 2,
    nintendo_gameboy: 4,
    nintendo_gameboy_advance: 5,
    nintendo_gameboy_color: 41,
    nintendo_64: 3,
    nintendo_nes: 7,
    nintendo_snes: 6,
    nintendo_switch: 4971,
    nintendo_switch_2: 5021,
    nintendo_wii: 9,
    nintendo_wii_u: 38,
    pico_8: null,
    sega_32x: 33,
    sega_cd: 21,
    sega_dreamcast: 16,
    sega_game_gear: 20,
    sega_genesis: 18,
    sega_master_system: 35,
    sega_saturn: 17,
    snk_neo_geo: 24,
    sony_playstation: 10,
    sony_playstation_2: 11,
    sony_playstation_3: 12,
    sony_playstation_4: 4919,
    sony_playstation_5: 4980,
    sony_playstation_portable: 13,
    sony_playstation_vita: 39,
  },
  igdb: {
    apple_ios: 39,
    microsoft_windows: 6,
    microsoft_windows_phone: 74,
    microsoft_xbox: 11,
    microsoft_xbox_360: 12,
    microsoft_xbox_one: 49,
    microsoft_xbox_series_x: 169,
    nec_turbografx_16: 86,
    nintendo_3ds: 37,
    nintendo_ds: 20,
    nintendo_gamecube: 21,
    nintendo_gameboy: 33,
    nintendo_gameboy_advance: 24,
    nintendo_gameboy_color: 22,
    nintendo_64: 4,
    nintendo_nes: 18,
    nintendo_snes: 19,
    nintendo_switch: 130,
    nintendo_switch_2: 508,
    nintendo_wii: 5,
    nintendo_wii_u: 41,
    pico_8: null,
    sega_32x: 30,
    sega_cd: 78,
    sega_dreamcast: 23,
    sega_game_gear: 35,
    sega_genesis: 29,
    sega_master_system: 64,
    sega_saturn: 32,
    snk_neo_geo: 80,
    sony_playstation: 7,
    sony_playstation_2: 8,
    sony_playstation_3: 9,
    sony_playstation_4: 48,
    sony_playstation_5: 167,
    sony_playstation_portable: 38,
    sony_playstation_vita: 46,
  },
  rawg: {
    apple_ios: 3,
    microsoft_windows: 4,
    microsoft_windows_phone: null,
    microsoft_xbox: 80,
    microsoft_xbox_360: 14,
    microsoft_xbox_one: 1,
    microsoft_xbox_series_x: 186,
    nec_turbografx_16: null,
    nintendo_3ds: 8,
    nintendo_ds: 9,
    nintendo_gamecube: 105,
    nintendo_gameboy: 26,
    nintendo_gameboy_advance: 24,
    nintendo_gameboy_color: 43,
    nintendo_64: 83,
    nintendo_nes: 49,
    nintendo_snes: 79,
    nintendo_switch: 7,
    nintendo_switch_2: null,
    nintendo_wii: 11,
    nintendo_wii_u: 10,
    pico_8: null,
    sega_32x: 117,
    sega_cd: 119,
    sega_dreamcast: null,
    sega_game_gear: 77,
    sega_genesis: 167,
    sega_master_system: 74,
    sega_saturn: null,
    snk_neo_geo: 12,
    sony_playstation: 27,
    sony_playstation_2: 15,
    sony_playstation_3: 16,
    sony_playstation_4: 18,
    sony_playstation_5: 187,
    sony_playstation_portable: 17,
    sony_playstation_vita: 19,
  },
}
