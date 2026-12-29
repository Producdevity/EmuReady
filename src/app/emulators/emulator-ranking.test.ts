import { describe, expect, it } from 'vitest'
import { countEmulators, type EmulatorList, rankPerSystem } from './emulator-ranking'
import { searchEmulators } from './search-emulators'

const ratings = [5, 3, 0, 0, 0, 0, 0, 0]
const none = { results: [], bestGames: [] }

function emulator(id: string, systemIds: string[]) {
  return {
    id,
    name: id,
    address: id.toLowerCase(),
    logo: null,
    systemIds,
    _count: { listings: 8, pcListings: 0 },
    reportCount: 8,
  }
}

const list: EmulatorList = {
  emulators: [
    emulator('Eden', ['switch']),
    emulator('NetherSX2', ['ps2']),
    emulator('Sudachi', ['switch']),
  ],
  systems: [
    {
      id: 'switch',
      name: 'Nintendo Switch',
      key: null,
      reportCount: 16,
      allDevices: {
        results: [
          { emulatorId: 'Sudachi', ratings },
          { emulatorId: 'Eden', ratings },
        ],
        bestGames: [],
      },
      onDevice: { results: [{ emulatorId: 'Eden', ratings }], bestGames: [] },
    },
    {
      id: 'ps2',
      name: 'Sony PlayStation 2',
      key: null,
      reportCount: 8,
      allDevices: { results: [{ emulatorId: 'NetherSX2', ratings }], bestGames: [] },
      onDevice: none,
    },
  ],
}

function namesOf(hasDevice: boolean) {
  return rankPerSystem(list, hasDevice).map((ranking) => ({
    anchor: ranking.anchor,
    ranked: ranking.ranked.map((entry) => entry.emulator.name),
    unrated: ranking.unrated.map((entry) => entry.name),
    isFromAllDevices: ranking.isFromAllDevices,
  }))
}

describe('rankPerSystem', () => {
  it('keeps the order of the server without a device', () => {
    expect(namesOf(false)).toEqual([
      {
        anchor: 'nintendo-switch',
        ranked: ['Sudachi', 'Eden'],
        unrated: [],
        isFromAllDevices: true,
      },
      {
        anchor: 'sony-playstation-2',
        ranked: ['NetherSX2'],
        unrated: [],
        isFromAllDevices: true,
      },
    ])
  })

  it('takes the results of the device, and all devices for a system it has none for', () => {
    const [onSwitch, onPs2] = namesOf(true)
    expect(onSwitch).toMatchObject({
      ranked: ['Eden'],
      unrated: ['Sudachi'],
      isFromAllDevices: false,
    })
    expect(onPs2).toMatchObject({ ranked: ['NetherSX2'], isFromAllDevices: true })
  })

  it('counts the emulators with and without reports', () => {
    expect(rankPerSystem(list, true).map(countEmulators)).toEqual([2, 1])
  })
})

describe('searchEmulators', () => {
  it.each([
    ['eden', ['Eden']],
    ['playstation 2', ['NetherSX2']],
    ['PS', []],
    ['switch nintendo', ['Eden', 'Sudachi']],
    ['nether sx2', ['NetherSX2']],
    ['eden ps2', []],
  ])('finds for "%s": %j', (search, names) => {
    expect(searchEmulators(list, search).map((entry) => entry.name)).toEqual(names)
  })
})
