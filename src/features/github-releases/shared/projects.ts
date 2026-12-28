import { DRIVER_SOURCES } from '@/data/driver-sources'

const EMULATOR_PROJECTS = [
  'ARMSX2/ARMSX2',
  'ARMSX2/ARMSX3',
  'Ashnar2602/X360-Mobile---OFFICIAL',
  'AzaharPlus/AzaharPlus',
  'Droid-Deck/DroidDeck',
  'GlazedBelmont/es-de-android-custom-systems',
  'JICA98/Bachata-S4',
  'KreitinnSoftware/MiceWine',
  'Medard22/Dolphin-MMJR2-VBI',
  'Producdevity/gamehub-lite',
  'RPCSX/rpcsx-ui-android',
  'SSimco/Cemu',
  'SapphireRhodonite/WatermelonDS',
  'Swordfish90/Lemuroid',
  'Trixarian/NetherSX2-classic',
  'Trixarian/NetherSX2-patch',
  'Vita3K/Vita3K',
  'aenu1/aps3e',
  'azahar-emu/azahar',
  'brunodev85/winlator',
  'coffincolors/winlator',
  'flyinghead/flycast',
  'igawa6/peanuts-native',
  'izzy2lost/PSX2',
  'izzy2lost/xemu',
  'oxters168/Pluvia',
  'phforner0/Xendroid-Plus',
  'rafaelvcaetano/melonDS-android',
  'rfandango/hakuX',
  'seleuco/MAME4droid-Current',
  'skylersaleh/SkyEmu',
  'utkarshdalal/GameNative',
  'weihuoya/citra',
]

const DRIVER_PROJECTS = DRIVER_SOURCES.flatMap((source) =>
  source.type === 'github-releases' ? [source.repository] : [],
)

export const GITHUB_PROJECTS = [...EMULATOR_PROJECTS, ...DRIVER_PROJECTS]

const EMULATOR_PAGE_SIZE = 30
/** Driver releases carry long notes and many files. */
const DRIVER_PAGE_SIZE = 15

export function releasesPerPage(repository: string): number {
  return DRIVER_PROJECTS.includes(repository) ? DRIVER_PAGE_SIZE : EMULATOR_PAGE_SIZE
}
