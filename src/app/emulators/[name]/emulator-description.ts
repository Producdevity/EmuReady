import { type EmulatorRecord } from '@/server/db/seo-queries'
import { getSystemsLabel } from '@/utils/systems-label'

/** For search results and link previews. */
export function getEmulatorDescription(emulator: Pick<EmulatorRecord, 'name' | 'systems'>): string {
  const systems = emulator.systems.map((system) => system.name)
  const subject =
    systems.length > 0 ? `${emulator.name} for ${getSystemsLabel(systems)}` : emulator.name
  return `${subject}: how games run, on which devices, and the settings that players use.`
}
