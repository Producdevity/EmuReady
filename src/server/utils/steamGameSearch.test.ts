import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.resetModules()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('STEAM_API_KEY', 'steam-test-key')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it('reads every page and skips odd entries', async () => {
  fetchMock
    .mockResolvedValueOnce(
      Response.json({
        response: {
          apps: [
            { appid: 220, name: 'Half-Life 2', last_modified: 1 },
            null,
            { appid: 221, name: '' },
            { appid: 222, name: 7 },
          ],
          have_more_results: true,
          last_appid: 222,
        },
      }),
    )
    .mockResolvedValueOnce(Response.json({ response: { apps: [{ appid: 500, name: 'Portal' }] } }))
  const { getSteamGamesData } = await import('./steamGameSearch')

  expect(await getSteamGamesData()).toEqual([
    { appid: 220, name: 'Half-Life 2' },
    { appid: 500, name: 'Portal' },
  ])
  expect(fetchMock.mock.calls[1]?.[0]).toHaveProperty(
    'search',
    expect.stringContaining('last_appid=222'),
  )
})

it('rejects an answer without an app list', async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ response: {} }))
  const { getSteamGamesData } = await import('./steamGameSearch')

  await expect(getSteamGamesData()).rejects.toThrow('expected response.apps array')
})
