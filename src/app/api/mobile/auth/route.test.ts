import { NextRequest } from 'next/server'
import { expect, it, vi } from 'vitest'
import { ClientUsageRecorder } from '@/features/api-access/client-usage/server/client-usage.recorder'
import type * as NextServer from 'next/server'

vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof NextServer>()),
  connection: vi.fn(),
}))
vi.mock('@clerk/nextjs/server', () => ({ auth: vi.fn(async () => ({ userId: null })) }))
vi.mock('@/server/db', () => ({ prisma: {} }))

const { GET } = await import('./route')

it('counts the call, also when nobody is signed in', async () => {
  const record = vi.spyOn(ClientUsageRecorder.prototype, 'record').mockReturnValueOnce()
  const response = await GET(new NextRequest('https://www.emuready.com/api/mobile/auth'))

  expect(response.status).toBe(401)
  expect(record).toHaveBeenCalledExactlyOnceWith(expect.any(Headers), ['/api/mobile/auth'])
})
