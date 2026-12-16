import { readFileSync } from 'node:fs'
import path from 'node:path'
import { compileFunction } from 'node:vm'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const ORIGIN = 'https://www.emuready.com'
const SERVICE_WORKER_SOURCE = readFileSync(path.join(process.cwd(), 'public/sw.js'), 'utf8')

interface FetchEventStub {
  request: Request
  respondWith: (response: Promise<Response>) => void
  waitUntil: (work: Promise<unknown>) => void
}

type FetchListener = (event: FetchEventStub) => void

const fetchMock = vi.fn<(request: Request) => Promise<Response>>()

function loadFetchListener(): FetchListener {
  const listeners = new Map<string, FetchListener>()
  const entries = new Map<string, Response>()
  const cache = {
    match: async (request: Request) => entries.get(request.url)?.clone(),
    put: async (request: Request, response: Response) => {
      entries.set(request.url, response)
    },
  }
  const worker = {
    location: new URL(ORIGIN),
    addEventListener: (type: string, listener: FetchListener) => listeners.set(type, listener),
  }

  compileFunction(SERVICE_WORKER_SOURCE, ['self', 'caches', 'clients', 'fetch'])(
    worker,
    { open: async () => cache },
    {},
    fetchMock,
  )

  const listener = listeners.get('fetch')
  if (!listener) throw new Error('The service worker registered no fetch listener')
  return listener
}

async function dispatch(listener: FetchListener, url: string, init?: RequestInit) {
  const responses: Promise<Response>[] = []
  const pending: Promise<unknown>[] = []

  listener({
    request: new Request(`${ORIGIN}${url}`, init),
    respondWith: (response) => responses.push(response),
    waitUntil: (work) => pending.push(work),
  })

  const response = await responses[0]
  const body = response ? await response.text() : null
  await Promise.all(pending)
  return body
}

function imageResponse(body: string) {
  const response = new Response(body, { headers: { 'content-type': 'image/png' } })
  Object.defineProperty(response, 'type', { value: 'basic' })
  return response
}

describe('service worker fetch handling', () => {
  beforeEach(() => {
    fetchMock.mockReset()
  })

  it.each([
    ['navigation payloads', '/listings?_rsc=abc', { headers: { rsc: '1' } }],
    ['report navigation payloads', '/listings/report-id?_rsc=abc', { headers: { rsc: '1' } }],
    ['documents', '/listings', { headers: { accept: 'text/html' } }],
    ['Next.js scripts', '/_next/static/chunks/app.js?dpl=build', undefined],
    ['Next.js images', '/_next/static/media/logo.png', undefined],
    ['API responses', '/api/trpc/listings.get', undefined],
    ['API images', '/api/images/cover.png', undefined],
    ['writes', '/uploads/cover.png', { method: 'POST' }],
  ])('leaves %s to the network', async (_label, url, init) => {
    const listener = loadFetchListener()

    expect(await dispatch(listener, url, init)).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('serves a repeated image from the cache', async () => {
    fetchMock.mockResolvedValue(imageResponse('logo'))
    const listener = loadFetchListener()

    expect(await dispatch(listener, '/assets/logo.png')).toBe('logo')
    expect(await dispatch(listener, '/assets/logo.png')).toBe('logo')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
