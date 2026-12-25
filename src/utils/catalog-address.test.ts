import { describe, expect, it } from 'vitest'
import {
  deviceHref,
  emulatorHref,
  findByAddress,
  nameToAddress,
  withAddresses,
} from './catalog-address'

const edenId = '11111111-aaaa-4aaa-8aaa-111111111111'
const otherId = '22222222-bbbb-4bbb-8bbb-222222222222'

describe('nameToAddress', () => {
  it.each([
    ['Eden', 'eden'],
    ['Ryujinx / Ryubing', 'ryujinx-ryubing'],
    ['Dolphin (MMJR 2)', 'dolphin-mmjr-2'],
    ['NetherSX2 Classic+', 'nethersx2-classic-plus'],
    ['Pokémon Mini', 'pokemon-mini'],
    ['  AYN  Odin 2 ', 'ayn-odin-2'],
    ['模拟器', ''],
  ])('turns %s into "%s"', (name, address) => {
    expect(nameToAddress(name)).toBe(address)
  })

  it('leaves an address as it is', () => {
    expect(nameToAddress('snapdragon-8-gen-2')).toBe('snapdragon-8-gen-2')
  })
})

describe('withAddresses', () => {
  it('uses the name alone when nothing else has it', () => {
    expect(withAddresses([{ id: edenId, name: 'Eden' }])).toEqual([
      { id: edenId, name: 'Eden', address: 'eden' },
    ])
  })

  it('adds a part of the ID to every entry whose name leads to the same address', () => {
    const entries = withAddresses([
      { id: edenId, name: 'Pocket 5' },
      { id: otherId, name: 'Pocket-5' },
    ])

    expect(entries.map((entry) => entry.address)).toEqual([
      'pocket-5-11111111',
      'pocket-5-22222222',
    ])
  })

  it('uses the ID for a name without Latin letters or digits', () => {
    expect(withAddresses([{ id: edenId, name: '模拟器' }])[0]?.address).toBe(edenId)
  })
})

describe('findByAddress', () => {
  const entries = withAddresses([
    { id: edenId, name: 'Eden' },
    { id: otherId, name: 'Dolphin' },
  ])

  it.each([
    ['its address', 'eden'],
    ['another spelling', 'EDEN'],
    ['its ID', edenId],
    ['an older name with its ID part', 'yuzu-fork-11111111'],
  ])('finds an entry by %s', (_, requested) => {
    expect(findByAddress(entries, requested)?.id).toBe(edenId)
  })

  it('leads a shared name to the first entry', () => {
    const shared = withAddresses([
      { id: otherId, name: 'Pocket 5' },
      { id: edenId, name: 'Pocket-5' },
    ])

    expect(findByAddress(shared, 'pocket-5')?.id).toBe(otherId)
    expect(findByAddress(shared, 'pocket-5-11111111')?.id).toBe(edenId)
  })

  it.each(['unknown', '', '-', '%'])('finds nothing for "%s"', (requested) => {
    expect(findByAddress(entries, requested)).toBeNull()
  })
})

describe('links', () => {
  it('leads to the page of an emulator and of a device', () => {
    expect(emulatorHref({ id: edenId, name: 'Eden' })).toBe('/emulators/eden')
    expect(deviceHref({ id: otherId, modelName: 'Odin 2', brand: { name: 'AYN' } })).toBe(
      '/devices/ayn-odin-2',
    )
  })

  it('uses the ID when the name gives no address', () => {
    expect(emulatorHref({ id: edenId, name: '模拟器' })).toBe(`/emulators/${edenId}`)
  })
})
