import { brandedName } from '@/utils/hardware-label'

interface CatalogEntry {
  id: string
  name: string
}

const ID_PART_LENGTH = 8

/** "NetherSX2 Classic+" becomes "nethersx2-classic-plus". Empty for a name without Latin letters or digits. */
export function nameToAddress(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replaceAll('+', ' plus ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/** Gives every entry an address of its own. Names that lead to the same one get a part of their ID. */
export function withAddresses<Entry extends CatalogEntry>(
  entries: readonly Entry[],
): (Entry & { address: string })[] {
  const uses = new Map<string, number>()
  for (const { name } of entries) {
    const address = nameToAddress(name)
    uses.set(address, (uses.get(address) ?? 0) + 1)
  }
  return entries.map((entry) => {
    const address = nameToAddress(entry.name)
    if (address === '') return { ...entry, address: entry.id }
    const isUnique = uses.get(address) === 1
    return { ...entry, address: isUnique ? address : `${address}-${idPart(entry.id)}` }
  })
}

/**
 * Also finds the entry of an address that is written differently, that ends in the ID part of an
 * older name, or that is the whole ID. A name that several entries share leads to the first one.
 */
export function findByAddress<Entry extends CatalogEntry & { address: string }>(
  entries: readonly Entry[],
  requested: string,
): Entry | null {
  const address = nameToAddress(requested)
  if (address === '') return null
  return (
    entries.find((entry) => entry.address === address) ??
    entries.find((entry) => entry.id === address) ??
    entries.find((entry) => nameToAddress(entry.name) === address) ??
    entries.find((entry) => address.endsWith(`-${idPart(entry.id)}`)) ??
    null
  )
}

function idPart(id: string): string {
  return id.slice(0, ID_PART_LENGTH)
}

export function emulatorHref(emulator: CatalogEntry): string {
  return `/emulators/${nameToAddress(emulator.name) || emulator.id}`
}

interface Device {
  id: string
  modelName: string
  brand: { name: string }
}

export function deviceHref(device: Device): string {
  return `/devices/${nameToAddress(brandedName(device)) || device.id}`
}
