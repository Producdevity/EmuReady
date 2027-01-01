import { expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { mobileListingsRouter } from './listings'
import { mobilePcListingsRouter } from './pcListings'

vi.mock('@/server/db', () => ({ prisma: {} }))

const TOO_MANY_IDS = Array.from({ length: 501 }, () => '00000000-0000-4000-a000-000000000001')
const context = { prisma, headers: new Headers(), apiKey: null, viewerId: null, session: null }

it('refuses more than 500 choices in one filter', async () => {
  await expect(
    mobileListingsRouter.createCaller(context).filterCounts({ emulatorIds: TOO_MANY_IDS }),
  ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
  await expect(
    mobilePcListingsRouter.createCaller(context).filterCounts({ gpuIds: TOO_MANY_IDS }),
  ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
})
