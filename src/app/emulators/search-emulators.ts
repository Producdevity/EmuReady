import { normalizeString } from '@/utils/text'
import { type EmulatorList, type ListedEmulator } from './emulator-ranking'

/** Every word has to be in the name of the emulator or of one of its systems. */
export function searchEmulators(list: EmulatorList, search: string): ListedEmulator[] {
  const words = normalizeString(search).split(/\s+/).filter(Boolean)
  const systemNames = new Map(list.systems.map((system) => [system.id, system.name]))

  return list.emulators.filter((emulator) => {
    const names = [emulator.name, ...emulator.systemIds.map((id) => systemNames.get(id) ?? '')]
    const texts = names.map(normalizeString)
    return texts.some((text) => {
      const joined = text.replaceAll(' ', '')
      return words.every((word) => text.includes(word) || joined.includes(word))
    })
  })
}
