import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest'
import {
  normalizeGameTitle,
  matchSteamAppIdsToNames,
  validateSteamAppIds,
} from './steamGameBatcher'
import * as steamGameSearch from './steamGameSearch'

const SAMPLE_STEAM_APPS = [
  { appid: 220, name: 'Half-Life 2' },
  { appid: 500, name: 'Left 4 Dead' },
]

describe('steamGameBatcher', () => {
  it.each([
    { title: 'Half-Life® 2', normalized: 'half life 2' },
    { title: '  The Legend of Zelda™: Breath  ', normalized: 'the legend of zelda breath' },
    { title: 'GAME© – Subtitle', normalized: 'game subtitle' },
  ])('normalizes the title $title', ({ title, normalized }) => {
    expect(normalizeGameTitle(title)).toBe(normalized)
  })

  describe('validateSteamAppIds', () => {
    it('accepts up to 1000 different ids', () => {
      const ids = Array.from({ length: 1000 }, (_, index) => String(index + 1))
      expect(validateSteamAppIds(ids)).toMatchObject({ valid: true, errors: [] })
    })

    it.each([
      { name: 'an empty batch', ids: [], error: 'Batch cannot be empty' },
      {
        name: '1001 ids',
        ids: Array.from({ length: 1001 }, (_, index) => String(index + 1)),
        error: 'Batch size exceeds maximum limit of 1000',
      },
      {
        name: 'a repeated id',
        ids: ['220', '500', '220'],
        error: 'Batch contains duplicate Steam App IDs',
      },
      { name: 'text', ids: ['220', 'abc'], error: 'Invalid Steam App ID format' },
      { name: 'a negative id', ids: ['-1'], error: 'Invalid Steam App ID format' },
      { name: 'a too large id', ids: ['10000001'], error: 'Steam App ID out of valid range' },
    ])('refuses $name', ({ ids, error }) => {
      const result = validateSteamAppIds(ids)
      expect(result.valid).toBe(false)
      expect(result.errors).toContainEqual(expect.stringContaining(error))
    })
  })

  describe('matchSteamAppIdsToNames', () => {
    beforeEach(() => {
      vi.spyOn(steamGameSearch, 'getSteamGamesData').mockResolvedValue(SAMPLE_STEAM_APPS)
    })

    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('answers each id in order with its name or as not found', async () => {
      await expect(matchSteamAppIdsToNames(['500', '999999', '220'])).resolves.toEqual([
        { steamAppId: '500', gameName: 'Left 4 Dead', matchStrategy: 'exact' },
        { steamAppId: '999999', gameName: null, matchStrategy: 'not_found' },
        { steamAppId: '220', gameName: 'Half-Life 2', matchStrategy: 'exact' },
      ])
    })

    it('answers not found for every id when Steam cannot be reached', async () => {
      vi.spyOn(steamGameSearch, 'getSteamGamesData').mockRejectedValue(new Error('Network error'))

      const results = await matchSteamAppIdsToNames(['220', '500'])

      expect(results).toHaveLength(2)
      expect(results[0]?.matchStrategy).toBe('not_found')
      expect(results[1]?.matchStrategy).toBe('not_found')
    })
  })
})
