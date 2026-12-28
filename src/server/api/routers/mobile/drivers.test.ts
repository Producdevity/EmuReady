import { expect, it, vi } from 'vitest'
import { mobileRouter } from '@/server/api/routers/mobile'
import { prisma } from '@/server/db'

vi.mock('@/server/db', () => ({ prisma: {} }))

const caller = mobileRouter.createCaller({
  session: null,
  apiKey: null,
  viewerId: null,
  headers: new Headers(),
  prisma,
})

it.each(['emulatorId', 'socId'])('rejects an invalid %s before reading reports', async (field) => {
  const input = { emulatorId: crypto.randomUUID(), socId: crypto.randomUUID(), [field]: 'invalid' }
  await expect(caller.drivers.results(input)).rejects.toMatchObject({ code: 'BAD_REQUEST' })
})
