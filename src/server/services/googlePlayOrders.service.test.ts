import { generateKeyPairSync } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { logger } from '@/lib/logger'
import { fetchPlayOrder, isPaidAppOrder } from './googlePlayOrders.service'

vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn() } }))

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status })
}

function serve(order: Response) {
  const fetchMock = vi.fn((url: string) =>
    Promise.resolve(url.includes('oauth2') ? json({ access_token: 'token' }) : order),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

beforeEach(() => {
  vi.stubEnv('GOOGLE_SA_CLIENT_EMAIL', 'service@test.iam.gserviceaccount.com')
  vi.stubEnv(
    'GOOGLE_SA_PRIVATE_KEY',
    privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe('fetchPlayOrder', () => {
  it('returns the order Google reports', async () => {
    const fetchMock = serve(json({ orderId: 'GPA.1', lineItems: [{}] }))

    await expect(fetchPlayOrder('com.emuready', 'GPA.1')).resolves.toEqual({
      orderId: 'GPA.1',
      lineItems: [{}],
    })
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringContaining('/applications/com.emuready/orders/GPA.1'),
      { headers: { Authorization: 'Bearer token' } },
    )
  })

  it('refuses a response that is not an order', async () => {
    serve(json({ unexpected: true }))

    await expect(fetchPlayOrder('com.emuready', 'GPA.1')).rejects.toThrow()
  })

  it('logs a failed lookup and keeps the Google response out of the error', async () => {
    serve(new Response('order belongs to another developer', { status: 404 }))

    const failure = fetchPlayOrder('com.emuready', 'GPA.1')

    await expect(failure).rejects.toThrow('Could not verify the Google Play order')
    await expect(failure).rejects.not.toThrow('another developer')
    expect(logger.error).toHaveBeenCalledWith('[googlePlayOrders] orders.get failed', {
      status: 404,
      detail: 'order belongs to another developer',
    })
  })

  it('refuses to run without service account credentials', async () => {
    vi.stubEnv('GOOGLE_SA_PRIVATE_KEY', '')
    const fetchMock = serve(json({ orderId: 'GPA.1' }))

    await expect(fetchPlayOrder('com.emuready', 'GPA.1')).rejects.toThrow(
      'Google service account missing',
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('isPaidAppOrder', () => {
  it.each([
    [{ orderId: 'a', paidAppDetails: {} }, true],
    [{ orderId: 'b', lineItems: [{}] }, true],
    [{ orderId: 'c', lineItems: [] }, false],
    [{ orderId: 'd' }, false],
  ])('classifies %o as paid: %s', (order, paid) => {
    expect(isPaidAppOrder(order)).toBe(paid)
  })
})
