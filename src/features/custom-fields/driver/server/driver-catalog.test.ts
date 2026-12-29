import axios, { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DRIVER_SOURCES } from '@/data/driver-sources'
import { logger } from '@/lib/logger'
import { ms } from '@/utils/time'

vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn() } }))

const MANIFEST_URL =
  'https://raw.githubusercontent.com/utkarshdalal/GameNative/master/manifest.json'

type Responder = (url: string, page: number) => unknown

function release(name: string, files: string[], publishedAt = '2026-01-01T00:00:00Z') {
  return {
    tag_name: name,
    name,
    published_at: publishedAt,
    assets: files.map((file) => ({ name: file })),
  }
}

function emptyResponse(url: string) {
  return url === MANIFEST_URL ? { items: { driver: [] } } : []
}

function getPage(params: unknown) {
  return params && typeof params === 'object' && 'page' in params && typeof params.page === 'number'
    ? params.page
    : 1
}

function mockGitHub(respond: Responder) {
  return vi.spyOn(axios, 'get').mockImplementation(async (url, config) => ({
    data: respond(url, getPage(config?.params)) ?? emptyResponse(url),
  }))
}

function rateLimitError() {
  const config = { headers: new AxiosHeaders({ Authorization: 'Bearer secret-token' }) }
  return new AxiosError('rate limited', undefined, config, undefined, {
    status: 403,
    statusText: 'Forbidden',
    headers: { 'x-ratelimit-remaining': '0' },
    config,
    data: {},
  })
}

async function loadCatalog() {
  vi.resetModules()
  return (await import('./driver-catalog')).getDriverVersions
}

beforeEach(() => {
  vi.restoreAllMocks()
  vi.mocked(logger.warn).mockClear()
})

describe('getDriverVersions', () => {
  it('lists every driver file and keeps the value older reports saved for the first one', async () => {
    mockGitHub((url) =>
      url.includes('K11MCH1')
        ? [release('v26 R8', ['Turnip_R8.zip', 'Turnip_R8_Gmem.zip', 'source.zip', 'notes.txt'])]
        : undefined,
    )
    const getDriverVersions = await loadCatalog()

    expect((await getDriverVersions()).releases).toEqual([
      {
        label: '[KIMCHI Turnip] v26 R8 (Turnip_R8.zip)',
        value: '[KIMCHI Turnip] v26 R8|||Turnip_R8.zip',
      },
      {
        label: '[KIMCHI Turnip] v26 R8 (Turnip_R8_Gmem.zip)',
        value: '[KIMCHI Turnip] v26 R8 (Turnip_R8_Gmem.zip)|||Turnip_R8_Gmem.zip',
      },
    ])
  })

  it('reads past the first page and puts the newest release first', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) =>
      release(`v${index}`, [`v${index}.zip`], '2025-01-01T00:00:00Z'),
    )
    mockGitHub((url, page) => {
      if (!url.includes('K11MCH1')) return undefined
      return page === 1 ? firstPage : [release('latest', ['latest.zip'], '2026-06-01T00:00:00Z')]
    })
    const getDriverVersions = await loadCatalog()

    const { releases } = await getDriverVersions()
    expect(releases).toHaveLength(101)
    expect(releases[0]?.label).toBe('[KIMCHI Turnip] latest')
  })

  it('leaves out builds Android emulators cannot load', async () => {
    mockGitHub((url) => {
      if (url.includes('Banners-Turnip')) {
        return [
          release('v27', ['Turnip-v27-A8xx-Linux.zip', 'Turnip-v27-Wayland.zip', 'Turnip-v27.zip']),
        ]
      }
      if (url.includes('nonadreno')) return [release('gamescope', ['gamescope.tzst'])]
      return undefined
    })
    const getDriverVersions = await loadCatalog()

    expect((await getDriverVersions()).releases).toEqual([
      { label: '[Banners Turnip] v27', value: '[Banners Turnip] v27|||Turnip-v27.zip' },
    ])
  })

  it("adds GameNative's own drivers without repeating files another source lists", async () => {
    mockGitHub((url) => {
      if (url.includes('purple-turnip')) return [release('T30', ['t30.adpkg.zip'])]
      if (url !== MANIFEST_URL) return undefined
      return {
        items: {
          driver: [
            { name: 'Turnip T30', url: 'https://downloads.example/drivers/T30.adpkg.zip' },
            { name: 'qcom-849.0', url: 'https://downloads.example/drivers/qcom-849.zip' },
          ],
        },
      }
    })
    const getDriverVersions = await loadCatalog()

    expect((await getDriverVersions()).releases.map((item) => item.value)).toEqual([
      '[Mr. Purple Turnip] T30|||t30.adpkg.zip',
      '[GameNative] qcom-849.0|||qcom-849.zip',
    ])
  })

  it('keeps the other sources when one fails', async () => {
    mockGitHub((url) => {
      if (url.includes('purple-turnip')) throw new Error('Not found')
      return url.includes('K11MCH1') ? [release('v26', ['v26.zip'])] : undefined
    })
    const getDriverVersions = await loadCatalog()

    expect(await getDriverVersions()).toEqual({
      releases: [{ label: '[KIMCHI Turnip] v26', value: '[KIMCHI Turnip] v26|||v26.zip' }],
      rateLimited: false,
    })
  })

  it('keeps the last known drivers of a source while it is down, then takes the new ones', async () => {
    let now = performance.now()
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    const kimchi = (version: string) => (url: string) =>
      url.includes('K11MCH1') ? [release(version, [`${version}.zip`])] : undefined
    const outage = () => {
      throw new Error('Service unavailable')
    }
    const getDriverVersions = await loadCatalog()
    const labels = async () => (await getDriverVersions()).releases.map((item) => item.label)

    mockGitHub(kimchi('v1'))
    expect(await labels()).toEqual(['[KIMCHI Turnip] v1'])

    mockGitHub(outage)
    now += ms.hours(7)
    await vi.waitFor(async () => {
      await getDriverVersions()
      expect(logger.warn).toHaveBeenCalledTimes(DRIVER_SOURCES.length)
    })
    expect(await labels()).toEqual(['[KIMCHI Turnip] v1'])

    mockGitHub(kimchi('v2'))
    now += ms.minutes(6)
    await vi.waitFor(async () => expect(await labels()).toEqual(['[KIMCHI Turnip] v2']))
  })

  it('never logs the GitHub token of a failed request', async () => {
    mockGitHub(() => {
      throw rateLimitError()
    })
    const getDriverVersions = await loadCatalog()
    await getDriverVersions()

    const logged = vi.mocked(logger.warn).mock.calls.flat()
    expect(logged).toHaveLength(DRIVER_SOURCES.length)
    expect(logged.every((entry) => typeof entry === 'string')).toBe(true)
    expect(logged.join()).not.toContain('secret-token')
  })

  it('reports the rate limit when no source answered, without asking again right away', async () => {
    const get = mockGitHub(() => {
      throw rateLimitError()
    })
    const getDriverVersions = await loadCatalog()

    expect(await getDriverVersions()).toMatchObject({ releases: [], rateLimited: true })
    await getDriverVersions()
    expect(get).toHaveBeenCalledTimes(DRIVER_SOURCES.length)
  })

  it('shares one request per source between simultaneous visitors', async () => {
    const get = mockGitHub(() => undefined)
    const getDriverVersions = await loadCatalog()

    await Promise.all([getDriverVersions(), getDriverVersions()])
    expect(get).toHaveBeenCalledTimes(DRIVER_SOURCES.length)
  })
})
