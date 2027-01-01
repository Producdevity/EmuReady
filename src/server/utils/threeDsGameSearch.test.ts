import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ms } from '@/utils/time'

vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn() } }))

const TITLES = [
  { id: '0004000000126100', code: 'CTR-P-BFGP', names: { GB: 'Monster Hunter™ 4 Ultimate' } },
  { id: '0004000000126300', code: 'CTR-P-BFGE', names: { US: 'Monster Hunter™ 4 Ultimate' } },
  { id: '00040000000AE400', code: 'CTR-P-AMHE', names: { US: 'MONSTER HUNTER 3 ULTIMATE' } },
  { id: '0004000000185B00', code: 'CTR-P-BXXZ', names: { HK: 'MONSTER HUNTER® X (日文版)' } },
  { id: '00040000001B5000', code: null, names: { US: 'Pokémon™ Ultra Sun' } },
  { id: '0004000000164800', code: 'CTR-N-BNDA', names: { US: 'Pokémon™ Sun' } },
  { id: '000400000014A300', code: 'CTR-N-NAHA', names: { US: 'Pokémon™ Sun Special Demo' } },
  { id: '00040000000DEF00', code: 'CTR-P-AAAJ', names: { JP: 'ドラゴンクエスト' } },
  { id: '01006A800016E000', code: 'HAC-BPAX', names: { US: 'Pokémon Scarlet' } },
]

const byId = <T>(value: (title: (typeof TITLES)[number]) => T) =>
  Object.fromEntries(TITLES.map((title) => [title.id, value(title)]))

const fetchMock = vi.fn<(url: string) => Promise<Response>>()

function answerWithTitles(): void {
  fetchMock.mockImplementation(async (url) => {
    if (url === 'https://dantheman827.github.io/nus-info/titles.json') {
      return Response.json({
        ...byId(({ id, code }) => ({ title_id: id, product_code: code })),
        broken: null,
      })
    }
    if (url === 'https://dantheman827.github.io/nus-info/title-names.json') {
      return Response.json({ ...byId(({ names }) => names), '00040000000DEF01': 42 })
    }
    throw new Error(`Unexpected address: ${url}`)
  })
}

async function loadedSearch() {
  const search = await import('./threeDsGameSearch')
  await search.loadThreeDsCatalog()
  return search
}

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  globalThis.threeDsCatalogState = undefined
  fetchMock.mockReset()
  answerWithTitles()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  globalThis.threeDsCatalogState = undefined
})

describe('the 3DS titles with the name of a game', () => {
  it('are found in every region, without the ones that only look alike', async () => {
    const search = await loadedSearch()

    const results = search.findThreeDsTitleIdForGameName('Monster Hunter 4 Ultimate')

    expect(results.map(({ titleId, region, score }) => [titleId, region, score])).toEqual([
      ['0004000000126300', 'US', 100],
      ['0004000000126100', 'GB', 100],
    ])
    expect(search.getBestThreeDsTitleIdMatch('Monster Hunter 4 Ultimate')).toBeNull()
  })

  it.each([
    { game: 'Pokemon Ultra Sun', titleId: '00040000001B5000' },
    { game: 'Pokémon Sun', titleId: '0004000000164800' },
    { game: 'Monster Hunter X', titleId: '0004000000185B00' },
    { game: 'ドラゴンクエスト', titleId: '00040000000DEF00' },
  ])('give one best match for $game', async ({ game, titleId }) => {
    const search = await loadedSearch()

    expect(search.getBestThreeDsTitleIdMatch(game)?.titleId).toBe(titleId)
  })

  it('give way to similar names that no app starts without asking', async () => {
    const search = await loadedSearch()

    const results = search.findThreeDsTitleIdForGameName('Monster Hunter Ultimate')

    expect(results.map(({ name }) => name)).toContain('MONSTER HUNTER 3 ULTIMATE')
    expect(Math.max(...results.map(({ score }) => score))).toBeLessThan(70)
    expect(search.getBestThreeDsTitleIdMatch('Monster Hunter Ultimate')).toBeNull()
  })

  it('are never demos or titles of another console', async () => {
    const search = await loadedSearch()

    const found = ['Pokémon Sun Special Demo', 'Pokémon Scarlet'].flatMap((name) =>
      search.findThreeDsTitleIdForGameName(name).map(({ titleId }) => titleId),
    )

    expect(found).not.toContain('000400000014A300')
    expect(found).not.toContain('01006A800016E000')
  })
})

describe('the source of the 3DS titles', () => {
  it('never keeps a lookup waiting', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}))
    const search = await import('./threeDsGameSearch')

    expect(() => search.findThreeDsTitleIdForGameName('Pokémon Sun')).toThrow('not loaded')
    expect(() => search.getBestThreeDsTitleIdMatch('Pokémon Sun')).toThrow('not loaded')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('is counted once it is loaded, and as empty when it could not load', async () => {
    const search = await import('./threeDsGameSearch')
    await expect(search.getThreeDsGamesStats()).resolves.toMatchObject({ cacheStatus: 'hit' })

    vi.resetModules()
    globalThis.threeDsCatalogState = undefined
    fetchMock.mockRejectedValue(new Error('GitHub is down'))
    const failedSearch = await import('./threeDsGameSearch')
    await expect(failedSearch.getThreeDsGamesStats()).resolves.toEqual({
      totalGames: 0,
      cacheStatus: 'empty',
    })
  })

  it('is asked again a few minutes after it failed, not at every lookup', async () => {
    fetchMock.mockRejectedValue(new Error('GitHub is down'))
    const search = await loadedSearch()
    expect(() => search.findThreeDsTitleIdForGameName('Pokémon Sun')).toThrow('not loaded')
    expect(fetchMock).toHaveBeenCalledTimes(2)

    answerWithTitles()
    await vi.advanceTimersByTimeAsync(ms.minutes(5))
    await search.loadThreeDsCatalog()

    expect(search.getBestThreeDsTitleIdMatch('Pokémon Sun')?.titleId).toBe('0004000000164800')
  })
})
