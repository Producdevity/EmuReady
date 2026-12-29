import { expect, it } from 'vitest'
import { fromTgdb, getAllDetails, getShortDetails } from './found-game'

const game = { id: 9, game_title: 'Kart' }

it.each([
  ['AO - Adult Only 18+', true],
  ['M - Mature 17+', false],
  ['E - Everyone', false],
  [undefined, false],
])('takes the rating %s as adult content: %s', (rating, isErotic) => {
  expect(fromTgdb({ ...game, rating }, undefined).isErotic).toBe(isErotic)
})

it('shortens a long list of systems', () => {
  const found = {
    ...fromTgdb({ ...game, release_date: '2017-04-28', players: 4 }, undefined),
    platforms: ['Wii U', 'Nintendo Switch', 'PC'],
    genres: ['Racing'],
  }

  expect(getShortDetails(found)).toBe('2017, Wii U, Nintendo Switch, 1 more system, Racing')
  expect(getAllDetails(found)).toBe('2017, Wii U, Nintendo Switch, PC, Racing, 4 players')
})
