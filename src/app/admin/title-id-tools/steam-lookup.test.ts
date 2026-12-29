import { expect, it } from 'vitest'
import { readSteamIds, toSteamRow, toSteamText } from './steam-lookup'

const notFound = {
  game_id: null,
  steam_app_id: '999',
  title: null,
  performance: null,
  emulator: null,
  device: null,
  listing: null,
}

it('reads IDs from lines and commas and counts what is not an ID', () => {
  expect(readSteamIds('620\n 1145360, 1091500;\n\nportal')).toEqual({
    ids: ['620', '1145360', '1091500'],
    ignoredCount: 1,
  })
})

it('reads a short answer', () => {
  const rows = [
    toSteamRow({
      ...notFound,
      game_id: 'game-1',
      steam_app_id: '620',
      title: 'Portal 2',
      performance: { id: 1, label: 'Perfect', rank: 1, description: null },
    }),
    toSteamRow(notFound),
  ]
  expect(rows[0]).toEqual({
    steamId: '620',
    gameId: 'game-1',
    title: 'Portal 2',
    facts: [],
    rating: expect.objectContaining({ label: 'Perfect', rank: 1 }),
  })
  expect(toSteamText(rows)).toBe('620: Portal 2, Perfect\n999: not found')
})

it('says so when the long answer has no game', () => {
  const row = toSteamRow({ steamAppId: '999', game: null, matchStrategy: 'not_found' })
  expect(row).toMatchObject({ steamId: '999', gameId: null, facts: [] })
})
