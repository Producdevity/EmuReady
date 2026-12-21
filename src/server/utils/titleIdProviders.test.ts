import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findSteamAppIdForGameName, getBestSteamAppIdMatch } from './steamGameSearch'
import {
  findTitleIdForGameName as findSwitchTitleIds,
  getBestTitleIdMatch as getSwitchBestTitleId,
} from './switchGameSearch'
import { findThreeDsTitleIdForGameName, getBestThreeDsTitleIdMatch } from './threeDsGameSearch'
import { getBestTitleIdResult, searchTitleIds } from './titleIdProviders'

vi.mock('./steamGameSearch', () => ({
  findSteamAppIdForGameName: vi.fn(),
  getBestSteamAppIdMatch: vi.fn(),
}))

vi.mock('./switchGameSearch', () => ({
  findTitleIdForGameName: vi.fn(),
  getBestTitleIdMatch: vi.fn(),
}))

vi.mock('./threeDsGameSearch', () => ({
  findThreeDsTitleIdForGameName: vi.fn(),
  getBestThreeDsTitleIdMatch: vi.fn(),
}))

const mockSteamSearch = vi.mocked(findSteamAppIdForGameName)
const mockSteamBest = vi.mocked(getBestSteamAppIdMatch)
const mockSwitchSearch = vi.mocked(findSwitchTitleIds)
const mockSwitchBest = vi.mocked(getSwitchBestTitleId)
const mockThreeDsSearch = vi.mocked(findThreeDsTitleIdForGameName)
const mockThreeDsBest = vi.mocked(getBestThreeDsTitleIdMatch)

describe('titleIdProviders', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('maps switch search results to unified shape', async () => {
    mockSwitchSearch.mockResolvedValueOnce([
      {
        titleId: '0100000000010000',
        name: 'Example Game',
        normalizedTitle: 'example game',
        score: 80,
      },
    ])

    const results = await searchTitleIds('nintendo_switch', 'Example', 5)

    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      providerId: 'nintendo_switch',
      productCode: null,
      region: undefined,
    })
  })

  it('maps 3DS search results with regional data', async () => {
    mockThreeDsSearch.mockResolvedValueOnce([
      {
        titleId: '00040000001A5F00',
        name: 'Mario Party Star Rush',
        normalizedTitle: 'mario party star rush',
        score: 92,
        region: 'US',
        productCode: 'CTR-N-BABE',
      },
    ])

    const results = await searchTitleIds('nintendo_3ds', 'Mario Party', 5)

    expect(results[0]).toMatchObject({
      providerId: 'nintendo_3ds',
      region: 'US',
      productCode: 'CTR-N-BABE',
    })
  })

  it('uses provider best match logic for 3DS', async () => {
    mockThreeDsBest.mockResolvedValueOnce('00040000001A5F00')
    mockThreeDsSearch.mockResolvedValueOnce([
      {
        titleId: '00040000001A5F00',
        name: 'Mario Party Star Rush',
        normalizedTitle: 'mario party star rush',
        score: 92,
        region: 'US',
        productCode: 'CTR-N-BABE',
      },
    ])

    const bestMatch = await getBestTitleIdResult('nintendo_3ds', 'Mario Party Star Rush')

    expect(mockThreeDsBest).toHaveBeenCalled()
    expect(bestMatch?.titleId).toBe('00040000001A5F00')
  })

  it('returns best match when provider threshold is met', async () => {
    mockSwitchBest.mockResolvedValueOnce('0100000000010000')
    mockSwitchSearch.mockResolvedValueOnce([
      {
        titleId: '0100000000010000',
        name: 'Example Game',
        normalizedTitle: 'example game',
        score: 80,
      },
    ])

    const bestMatch = await getBestTitleIdResult('nintendo_switch', 'Example Game')

    expect(bestMatch?.titleId).toBe('0100000000010000')
  })

  it('returns null when provider does not return a best match', async () => {
    mockSwitchBest.mockResolvedValueOnce(null)

    const bestMatch = await getBestTitleIdResult('nintendo_switch', 'Missing Game')

    expect(bestMatch).toBeNull()
  })

  it('maps Steam search results to unified shape', async () => {
    mockSteamSearch.mockResolvedValueOnce([
      {
        appId: '220',
        name: 'Half-Life 2',
        normalizedTitle: 'half life 2',
        score: 95,
      },
    ])

    const results = await searchTitleIds('steam', 'Half-Life 2', 5)

    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      titleId: '220',
      providerId: 'steam',
      productCode: null,
      region: undefined,
    })
  })

  it('uses provider best match logic for Steam', async () => {
    mockSteamBest.mockResolvedValueOnce('730')
    mockSteamSearch.mockResolvedValueOnce([
      {
        appId: '730',
        name: 'Counter-Strike 2',
        normalizedTitle: 'counter strike 2',
        score: 98,
      },
    ])

    const bestMatch = await getBestTitleIdResult('steam', 'Counter-Strike 2')

    expect(mockSteamBest).toHaveBeenCalled()
    expect(bestMatch?.titleId).toBe('730')
  })

  it('returns null when Steam provider does not return a best match', async () => {
    mockSteamBest.mockResolvedValueOnce(null)

    const bestMatch = await getBestTitleIdResult('steam', 'NonExistentGame')

    expect(bestMatch).toBeNull()
  })
})
