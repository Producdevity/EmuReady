import { describe, expect, it } from 'vitest'
import { titleReadings, titleSearches, titleWords } from './title-words'

describe('titleWords', () => {
  it.each([
    ['The Legend of Zelda: Majora’s Mask', ['legend', 'of', 'zelda', 'majoras', 'mask']],
    ['Final Fantasy VII', ['final', 'fantasy', '7']],
    ['Final Fantasy Ⅸ', ['final', 'fantasy', '9']],
    ['Mega Man X', ['mega', 'man', 'x']],
    ['GoldenEye 007', ['goldeneye', '7']],
    ['Ōkami™', ['okami']],
    ['Æon Flux', ['aeon', 'flux']],
    ['Ratchet & Clank', ['ratchet', 'clank']],
    ['Puyo Puyo+', ['puyo', 'puyo', 'plus']],
    ['ファイナルファンタジーVII', ['ファイナルファンタジー', '7']],
    ['สามก๊ก ที่รัก', ['สามก๊ก', 'ที่รัก']],
    ['हिन्दी कहानी।', ['हिन्दी', 'कहानी']],
    ['The', ['the']],
    ['!!!', []],
  ])('%s', (title, words) => {
    expect(titleWords(title)).toEqual(words)
  })
})

describe('titleReadings', () => {
  it('reads a title without its brackets and as both titles of a pair', () => {
    expect(titleReadings('God of War (2018)')).toContainEqual(['god', 'of', 'war'])
    expect(titleReadings('Pokémon Sword/Shield')).toEqual(
      expect.arrayContaining([
        ['pokemon', 'sword'],
        ['pokemon', 'shield'],
      ]),
    )
  })
})

describe('titleSearches', () => {
  it.each([
    [
      'Zelda - Ocarina of Time',
      [
        ['zelda', 'ocarina', 'time'],
        ['zelda', 'ocarina', 'of', 'time'],
      ],
    ],
    [
      'Dark Souls 2',
      [
        ['dark', 'souls'],
        ['dark', 'souls', '2'],
        ['dark', 'souls', 'ii'],
      ],
    ],
    ['Tekken3', [['tekken'], ['tekken', 'tekken3']]],
    ['NBA 2K24', [['nba'], ['nba', '2k24']]],
    ['Disney’s Aladdin', [['aladdin'], ['disneys', 'aladdin']]],
    ['Puyo Puyo+', [['puyo']]],
    ['XIII', [['13'], ['xiii']]],
    ['1942', [['1942']]],
    ['X', [['x'], ['10']]],
    ['S.T.A.L.K.E.R.', [['stlker']]],
    ['ゼルダ', [['セルタ']]],
    ['!!!', []],
  ])('%s', (title, searches) => {
    expect(titleSearches(titleWords(title))).toEqual(searches)
  })
})
