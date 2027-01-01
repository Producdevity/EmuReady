import { expect, it } from 'vitest'
import { searchItems } from './simpleSearch'

const names = ['Retroid Pocket 3+', 'Retroid Pocket 5', 'Steam Deck OLED', 'ANBERNIC RG505']

it.each([
  { search: '  ', found: names },
  { search: 'RETROID poc', found: ['Retroid Pocket 3+', 'Retroid Pocket 5'] },
  { search: 'Retroid 5', found: ['Retroid Pocket 5'] },
  { search: '3+', found: ['Retroid Pocket 3+'] },
  { search: 'Nintendo Switch', found: [] },
])('finds the names with every word of "$search"', ({ search, found }) => {
  expect(searchItems(names, search, (name) => name)).toEqual(found)
})
