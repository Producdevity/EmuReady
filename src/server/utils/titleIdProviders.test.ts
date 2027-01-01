import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findSteamAppIdForGameName, getBestSteamAppIdMatch } from './steamGameSearch'
import { findTitleIdForGameName, getBestTitleIdMatch } from './switchGameSearch'
import { findThreeDsTitleIdForGameName, getBestThreeDsTitleIdMatch } from './threeDsGameSearch'
import { getBestTitleIdResult, searchTitleIds } from './titleIdProviders'

vi.mock('./steamGameSearch')
vi.mock('./switchGameSearch')
vi.mock('./threeDsGameSearch')

const game = { name: 'Game', normalizedTitle: 'game', score: 92 }
const threeDsGame = {
  ...game,
  titleId: '00040000001A5F00',
  region: 'US',
  productCode: 'CTR-N-BABE',
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(findSteamAppIdForGameName).mockResolvedValue([{ ...game, appId: '220' }])
  vi.mocked(findTitleIdForGameName).mockResolvedValue([{ ...game, titleId: '0100000000010000' }])
  vi.mocked(findThreeDsTitleIdForGameName).mockReturnValue([threeDsGame])
})

const providers = [
  {
    id: 'steam',
    titleId: '220',
    findsOne: () => vi.mocked(getBestSteamAppIdMatch).mockResolvedValue('220'),
    findsNone: () => vi.mocked(getBestSteamAppIdMatch).mockResolvedValue(null),
    details: { region: undefined, productCode: null },
  },
  {
    id: 'nintendo_switch',
    titleId: '0100000000010000',
    findsOne: () => vi.mocked(getBestTitleIdMatch).mockResolvedValue('0100000000010000'),
    findsNone: () => vi.mocked(getBestTitleIdMatch).mockResolvedValue(null),
    details: { region: undefined, productCode: null },
  },
  {
    id: 'nintendo_3ds',
    titleId: threeDsGame.titleId,
    findsOne: () => vi.mocked(getBestThreeDsTitleIdMatch).mockReturnValue(threeDsGame),
    findsNone: () => vi.mocked(getBestThreeDsTitleIdMatch).mockReturnValue(null),
    details: { region: 'US', productCode: 'CTR-N-BABE' },
  },
] as const

describe.each(providers)(
  'the title ids of $id',
  ({ id, titleId, details, findsOne, findsNone }) => {
    it('come in the same shape as those of the other platforms', async () => {
      await expect(searchTitleIds(id, 'Game', 5)).resolves.toMatchObject([
        { ...game, titleId, providerId: id, ...details },
      ])
    })

    it('have a best match only when the platform is sure of one', async () => {
      findsOne()
      await expect(getBestTitleIdResult(id, 'Game')).resolves.toMatchObject({ titleId })

      findsNone()
      await expect(getBestTitleIdResult(id, 'Game')).resolves.toBeNull()
    })
  },
)
