import axios, { AxiosError, AxiosHeaders } from 'axios'
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '@/app/api/mobile/trpc/[trpc]/route'
import { ClientUsageRecorder } from '@/features/api-access/client-usage/server/client-usage.recorder'
import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { prisma } from '@/server/db'
import { ms } from '@/utils/time'
import { mobileReleasesRouter } from './releases'
import type * as NextServer from 'next/server'

const consumeRequest = vi.hoisted(() => vi.fn())
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof NextServer>()),
  connection: vi.fn(),
}))
vi.mock('@/server/services/api-access.service', () => ({
  createApiAccessService: () => ({ authorize: async () => ({ id: 'key' }), consumeRequest }),
}))
vi.mock('@/server/db', () => ({ prisma: {} }))
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn() } }))

const caller = mobileReleasesRouter.createCaller({
  prisma,
  session: null,
  viewerId: null,
  apiKey: null,
  headers: undefined,
})
const repo = 'flyinghead/flycast'
const base = `https://api.github.com/repos/${repo}/releases`
const start = '2026-01-01T00:00:00.000Z'
const asset = {
  id: 8,
  name: 'flycast-1.apk',
  digest: `sha256:${'a'.repeat(64)}`,
  size: 12,
  updated_at: start,
  browser_download_url: 'https://github.com/flyinghead/flycast/releases/download/v1/flycast-1.apk',
}
const release = {
  id: 7,
  name: null,
  draft: false,
  body: 'Notes',
  tag_name: 'v1',
  prerelease: false,
  published_at: start,
  html_url: 'https://github.com/flyinghead/flycast/releases/tag/v1',
  assets: [asset],
}

function page(number: number) {
  return caller.get({ kind: 'page', repo, page: number })
}

function response(data: unknown, status = 200) {
  return { data, status, headers: { etag: '"abc"', link: '<url>; rel="next"' } }
}

function mockGitHub() {
  return vi.spyOn(axios, 'get').mockResolvedValue(response([release]))
}

let get: ReturnType<typeof mockGitHub>

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(start) })
  vi.stubEnv('GITHUB_API_TOKEN', 'test-credential')
  get = mockGitHub()
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('releases.get', () => {
  it('serves the public mobile GET and records a call even when the API key is throttled', async () => {
    const record = vi.spyOn(ClientUsageRecorder.prototype, 'record').mockReturnValue()
    const input = JSON.stringify({ json: { repo, kind: 'page', page: 4 } })
    const path = '/api/mobile/trpc/releases.get'
    const url = `https://example.test${path}?input=${encodeURIComponent(input)}`
    const success = await GET(new NextRequest(url))
    expect(success.status).toBe(200)
    expect(await success.json()).toMatchObject({
      result: { data: { json: { checkedAt: start, releases: [{ tag_name: 'v1' }] } } },
    })
    consumeRequest.mockImplementationOnce(() => AppError.tooManyRequests())
    const denied = await GET(new NextRequest(url, { headers: { 'x-api-key': 'test-key' } }))
    expect(denied.status).toBe(429)
    expect(record).toHaveBeenCalledTimes(2)
    expect(record).toHaveBeenLastCalledWith(expect.any(Headers), [path])
    expect(get).toHaveBeenCalledOnce()
  })

  it.each([
    { repo: 'other/project', kind: 'page', page: 1 },
    { repo: `${repo}/../../other`, kind: 'latest' },
    { repo, kind: 'page', page: 0 },
    { repo, kind: 'page', page: 101 },
    { repo, kind: 'tag', tag: '..' },
    { repo, kind: 'tag', tag: 'x/../y' },
    { repo: 'Droid-Deck/Drivers', kind: 'latest' },
  ] as const)('rejects %o before contacting GitHub', async (input) => {
    await expect(caller.get(input)).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    expect(get).not.toHaveBeenCalled()
  })

  it('coalesces concurrent readers, strips drafts and private fields, and reuses a fresh page', async () => {
    get.mockResolvedValueOnce(response([{ draft: true }, { ...release, author: 'ignored' }]))
    const answers = await Promise.all(Array.from({ length: 100 }, () => page(1)))
    expect(answers.every((result) => JSON.stringify(result) === JSON.stringify(answers[0]))).toBe(
      true,
    )
    const result = await page(1)
    expect(result).toEqual(answers[0])
    expect(result).toMatchObject({
      checkedAt: start,
      more: true,
      releases: [{ assets: [{ digest: asset.digest }] }],
    })
    expect(JSON.stringify(result)).not.toMatch(/"id"|author|draft/)
    expect(get).toHaveBeenCalledExactlyOnceWith(
      `${base}?per_page=30&page=1`,
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer test-credential' }),
        maxRedirects: 0,
      }),
    )
  })

  it('preserves IDs and omits emulator-only fields for drivers', async () => {
    const result = await caller.get({ kind: 'page', repo: 'Droid-Deck/Drivers', page: 1 })
    expect(result).toMatchObject({ releases: [{ id: 7, assets: [{ id: 8 }] }] })
    expect(JSON.stringify(result)).not.toMatch(/html_url|updated_at/)
    expect(get.mock.calls[0]?.[0]).toContain('?per_page=15&page=1')
  })

  it('separates latest and encoded tags and caches missing tags', async () => {
    get.mockResolvedValueOnce(response(release)).mockResolvedValueOnce(response({}, 404))
    expect(await caller.get({ repo, kind: 'latest' })).toMatchObject({
      release: { tag_name: 'v1' },
    })
    const tagged = () => caller.get({ repo, kind: 'tag', tag: 'a/b+1' })
    expect(await tagged()).toMatchObject({ release: null })
    expect(await tagged()).toMatchObject({ release: null })
    expect(get.mock.calls.map(([url]) => url)).toEqual([`${base}/latest`, `${base}/tags/a%2Fb%2B1`])
  })

  it('retains the original age across failures, then revalidates with an ETag', async () => {
    const first = await page(2)
    vi.setSystemTime(Date.now() + ms.minutes(16))
    get.mockRejectedValueOnce(new Error('Authorization: Bearer test-credential'))
    expect(await page(2)).toEqual({ ...first, stale: true })
    expect(await page(2)).toEqual({ ...first, stale: true })
    expect(get).toHaveBeenCalledTimes(2)
    expect(vi.mocked(logger.warn).mock.calls).toEqual([
      ['GitHub release lookup failed', { repo, kind: 'page', status: undefined }],
    ])
    vi.setSystemTime(Date.now() + ms.minutes(2))
    get.mockResolvedValueOnce(response(null, 304))
    expect(await page(2)).toEqual({ ...first, checkedAt: new Date().toISOString() })
    expect(get.mock.lastCall?.[1]?.headers).toHaveProperty('If-None-Match', '"abc"')
  })

  it('backs off across projects, returns stale pages and reports a cold miss as 429', async () => {
    const first = await page(3)
    vi.setSystemTime(Date.now() + ms.minutes(16))
    const config = { headers: new AxiosHeaders({ Authorization: 'Bearer test-credential' }) }
    const error = new AxiosError('test-credential', undefined, config, undefined, {
      config,
      status: 403,
      statusText: 'Forbidden',
      headers: { 'x-ratelimit-remaining': '0', 'retry-after': '90' },
      data: {},
    })
    get.mockRejectedValueOnce(error)
    expect(await page(3)).toEqual({ ...first, stale: true })
    await expect(caller.get({ kind: 'latest', repo: 'Vita3K/Vita3K' })).rejects.toMatchObject({
      code: 'TOO_MANY_REQUESTS',
    })
    expect(get).toHaveBeenCalledTimes(2)
    expect(vi.mocked(logger.warn).mock.lastCall?.[1]).toMatchObject({ status: 403 })
    expect(JSON.stringify(vi.mocked(logger.warn).mock.calls)).not.toMatch(
      /Authorization|test-credential|retry-after/,
    )
    vi.setSystemTime(Date.now() + ms.seconds(90))
    await page(3)
    expect(get).toHaveBeenCalledTimes(3)
  })
})
