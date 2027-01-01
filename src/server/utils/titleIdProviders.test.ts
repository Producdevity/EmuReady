import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findSteamAppIdForGameName, getBestSteamAppIdMatch } from './steamGameSearch'
import { findTitleIdForGameName, getBestTitleIdMatch } from './switchGameSearch'
import { findThreeDsTitleIdForGameName, getBestThreeDsTitleIdMatch } from './threeDsGameSearch'
import { getBestTitleIdResult, searchTitleIds } from './titleIdProviders'

vi.mock('./steamGameSearch')
vi.mock('./switchGameSearch')
vi.mock('./threeDsGameSearch')

const game = { name: 'Game', normalizedTitle: 'game', score: 92 }

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(findSteamAppIdForGameName).mockResolvedValue([{ ...game, appId: '220' }])
  vi.mocked(findTitleIdForGameName).mockResolvedValue([{ ...game, titleId: '0100000000010000' }])
  vi.mocked(findThreeDsTitleIdForGameName).mockResolvedValue([
    { ...game, titleId: '00040000001A5F00', region: 'US', productCode: 'CTR-N-BABE' },
  ])
})

const providers = [
  {
    id: 'steam',
    best: getBestSteamAppIdMatch,
    titleId: '220',
    details: { region: undefined, productCode: null },
  },
  {
    id: 'nintendo_switch',
    best: getBestTitleIdMatch,
    titleId: '0100000000010000',
    details: { region: undefined, productCode: null },
  },
  {
    id: 'nintendo_3ds',
    best: getBestThreeDsTitleIdMatch,
    titleId: '00040000001A5F00',
    details: { region: 'US', productCode: 'CTR-N-BABE' },
  },
] as const

describe.each(providers)('the title ids of $id', ({ id, best, titleId, details }) => {
  it('come in the same shape as those of the other platforms', async () => {
    await expect(searchTitleIds(id, 'Game', 5)).resolves.toMatchObject([
      { ...game, titleId, providerId: id, ...details },
    ])
  })

  it('have a best match only when the platform is sure of one', async () => {
    vi.mocked(best).mockResolvedValueOnce(titleId)
    await expect(getBestTitleIdResult(id, 'Game')).resolves.toMatchObject({ titleId })

    vi.mocked(best).mockResolvedValueOnce(null)
    await expect(getBestTitleIdResult(id, 'Game')).resolves.toBeNull()
  })
})
