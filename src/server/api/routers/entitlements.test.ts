import { afterEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { Role } from '@orm'
import { entitlementsRouter } from './entitlements'
import type * as playOrders from '@/server/services/googlePlayOrders.service'

const entitlementMocks = vi.hoisted(() => ({
  fetchPlayOrder: vi.fn(),
  claimPlayOrder: vi.fn(),
  listActiveByUser: vi.fn(),
}))
const TEST_ORDER_ID = 'GPA.1234-5678'
const TEST_USER = {
  id: '00000000-0000-4000-a000-000000000001',
  email: 'test@test.com',
  name: 'Test User',
  role: Role.USER,
  permissions: [],
  showNsfw: false,
}

vi.mock('@/server/services/googlePlayOrders.service', async (importOriginal) => ({
  ...(await importOriginal<typeof playOrders>()),
  fetchPlayOrder: entitlementMocks.fetchPlayOrder,
}))

vi.mock('@/server/repositories/entitlements.repository', () => ({
  EntitlementsRepository: class MockEntitlementsRepository {
    claimPlayOrder = entitlementMocks.claimPlayOrder
    listActiveByUser = entitlementMocks.listActiveByUser
  },
}))

function createCaller() {
  return entitlementsRouter.createCaller({
    session: {
      user: TEST_USER,
    },
    prisma,
    headers: new Headers(),
  })
}

describe('entitlements router', () => {
  afterEach(() => {
    vi.clearAllMocks()
    vi.unstubAllEnvs()
  })

  it.each([
    ['true', true],
    ['false', false],
  ])('reports whether Google Play verification is enabled', async (value, expected) => {
    vi.stubEnv('ENABLE_ANDROID_ENTITLEMENT_VERIFICATION', value)
    entitlementMocks.listActiveByUser.mockResolvedValueOnce([])

    await expect(createCaller().getMy()).resolves.toEqual({
      items: [],
      eligible: false,
      playVerificationEnabled: expected,
    })
  })

  it('rejects Google Play claims when Android entitlement verification is disabled', async () => {
    vi.stubEnv('ENABLE_ANDROID_ENTITLEMENT_VERIFICATION', 'false')

    await expect(
      createCaller().claimPlayOrder({ orderId: 'GPA.1234-5678-9012-34567' }),
    ).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      message: 'Operation not allowed: Android entitlement verification is disabled',
    })
    expect(entitlementMocks.fetchPlayOrder).not.toHaveBeenCalled()
    expect(entitlementMocks.claimPlayOrder).not.toHaveBeenCalled()
  })

  it('grants an entitlement for a processed paid app order when verification is enabled', async () => {
    vi.stubEnv('ENABLE_ANDROID_ENTITLEMENT_VERIFICATION', 'true')
    vi.stubEnv('ANDROID_PACKAGE_NAME', 'com.example.emuready')
    entitlementMocks.fetchPlayOrder.mockResolvedValueOnce({
      orderId: TEST_ORDER_ID,
      state: 'PROCESSED',
      lineItems: [{ paidAppDetails: {} }],
    })
    entitlementMocks.claimPlayOrder.mockResolvedValueOnce({})

    await expect(createCaller().claimPlayOrder({ orderId: TEST_ORDER_ID })).resolves.toEqual({
      ok: true,
    })
    expect(entitlementMocks.fetchPlayOrder).toHaveBeenCalledWith(
      'com.example.emuready',
      TEST_ORDER_ID,
    )
    expect(entitlementMocks.claimPlayOrder).toHaveBeenCalledWith(TEST_USER.id, TEST_ORDER_ID)
  })

  it.each([
    ['an in-app purchase', { state: 'PROCESSED', lineItems: [{}] }],
    ['a refunded order', { state: 'REFUNDED', lineItems: [{ paidAppDetails: {} }] }],
  ])('does not grant anything for %s', async (_, order) => {
    vi.stubEnv('ENABLE_ANDROID_ENTITLEMENT_VERIFICATION', 'true')
    vi.stubEnv('ANDROID_PACKAGE_NAME', 'com.example.emuready')
    entitlementMocks.fetchPlayOrder.mockResolvedValueOnce({ orderId: TEST_ORDER_ID, ...order })

    await expect(createCaller().claimPlayOrder({ orderId: TEST_ORDER_ID })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
    expect(entitlementMocks.claimPlayOrder).not.toHaveBeenCalled()
  })
})
