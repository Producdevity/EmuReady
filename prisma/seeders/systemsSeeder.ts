import { PLATFORM_MAPPINGS } from '@/data/constants'
import { type PrismaClient } from '@orm/client'

type SystemData = {
  name: string
  key?: string
  tgdbPlatformId?: number | null
}

const systems: SystemData[] = [
  {
    name: 'Apple iOS',
    key: 'apple_ios',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.apple_ios ?? undefined,
  },
  {
    name: 'Microsoft Windows',
    key: 'microsoft_windows',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.microsoft_windows ?? undefined,
  },
  {
    name: 'Microsoft Windows Phone',
    key: 'microsoft_windows_phone',
  },
  {
    name: 'Microsoft Xbox 360',
    key: 'microsoft_xbox_360',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.microsoft_xbox_360 ?? undefined,
  },
  {
    name: 'Microsoft Xbox',
    key: 'microsoft_xbox',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.microsoft_xbox ?? undefined,
  },
  {
    name: 'NEC TurboGrafx-16',
    key: 'nec_turbografx_16',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.nec_turbografx_16 ?? undefined,
  },
  {
    name: 'Nintendo 3DS',
    key: 'nintendo_3ds',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.nintendo_3ds ?? undefined,
  },
  {
    name: 'Nintendo 64',
    key: 'nintendo_64',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.nintendo_64 ?? undefined,
  },
  {
    name: 'Nintendo DS',
    key: 'nintendo_ds',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.nintendo_ds ?? undefined,
  },
  {
    name: 'Nintendo Entertainment System',
    key: 'nintendo_nes',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.nintendo_nes ?? undefined,
  },
  {
    name: 'Nintendo Game Boy',
    key: 'nintendo_gameboy',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.nintendo_gameboy ?? undefined,
  },
  {
    name: 'Nintendo Game Boy Advance',
    key: 'nintendo_gameboy_advance',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.nintendo_gameboy_advance ?? undefined,
  },
  {
    name: 'Nintendo Game Boy Color',
    key: 'nintendo_gameboy_color',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.nintendo_gameboy_color ?? undefined,
  },
  {
    name: 'Nintendo GameCube',
    key: 'nintendo_gamecube',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.nintendo_gamecube ?? undefined,
  },
  {
    name: 'Nintendo Switch',
    key: 'nintendo_switch',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.nintendo_switch ?? undefined,
  },
  {
    name: 'Nintendo Switch 2',
    key: 'nintendo_switch_2',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.nintendo_switch_2 ?? undefined,
  },
  {
    name: 'Nintendo Wii U',
    key: 'nintendo_wii_u',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.nintendo_wii_u ?? undefined,
  },
  {
    name: 'Nintendo Wii',
    key: 'nintendo_wii',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.nintendo_wii ?? undefined,
  },
  {
    name: 'PICO-8',
    key: 'pico_8',
  },
  {
    name: 'Sega 32X',
    key: 'sega_32x',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.sega_32x ?? undefined,
  },
  {
    name: 'Sega CD',
    key: 'sega_cd',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.sega_cd ?? undefined,
  },
  {
    name: 'Sega Dreamcast',
    key: 'sega_dreamcast',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.sega_dreamcast ?? undefined,
  },
  {
    name: 'Sega Game Gear',
    key: 'sega_game_gear',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.sega_game_gear ?? undefined,
  },
  {
    name: 'Sega Genesis',
    key: 'sega_genesis',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.sega_genesis ?? undefined,
  },
  {
    name: 'Sega Master System',
    key: 'sega_master_system',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.sega_master_system ?? undefined,
  },
  {
    name: 'Sega Saturn',
    key: 'sega_saturn',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.sega_saturn ?? undefined,
  },
  {
    name: 'SNK Neo Geo',
    key: 'snk_neo_geo',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.snk_neo_geo ?? undefined,
  },
  {
    name: 'Sony PlayStation 2',
    key: 'sony_playstation_2',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.sony_playstation_2 ?? undefined,
  },
  {
    name: 'Sony PlayStation 3',
    key: 'sony_playstation_3',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.sony_playstation_3 ?? undefined,
  },
  {
    name: 'Sony PlayStation 4',
    key: 'sony_playstation_4',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.sony_playstation_4 ?? undefined,
  },
  {
    name: 'Sony PlayStation 5',
    key: 'sony_playstation_5',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.sony_playstation_5 ?? undefined,
  },
  {
    name: 'Sony PlayStation Portable',
    key: 'sony_playstation_portable',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.sony_playstation_portable ?? undefined,
  },
  {
    name: 'Sony PlayStation Vita',
    key: 'sony_playstation_vita',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.sony_playstation_vita ?? undefined,
  },
  {
    name: 'Sony PlayStation',
    key: 'sony_playstation',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.sony_playstation ?? undefined,
  },
  {
    name: 'Super Nintendo Entertainment System',
    key: 'nintendo_snes',
    tgdbPlatformId: PLATFORM_MAPPINGS.tgdb.nintendo_snes ?? undefined,
  },
]

async function systemsSeeder(prisma: PrismaClient) {
  console.info('🌱 Seeding systems...')

  for (const system of systems) {
    await prisma.system.upsert({
      where: { name: system.name },
      update: {
        ...(system.key ? { key: system.key } : {}),
        ...(system.tgdbPlatformId !== undefined ? { tgdbPlatformId: system.tgdbPlatformId } : {}),
      },
      create: system,
    })
  }

  console.info('✅ Systems seeded successfully')
}

export default systemsSeeder
