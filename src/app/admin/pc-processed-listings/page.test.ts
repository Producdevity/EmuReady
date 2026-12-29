import { expect, it, vi } from 'vitest'
import PcProcessedListingsPage from './page'

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn<(href: string) => void>() }))
vi.mock('next/navigation', () => ({ redirect }))
vi.mock('@clerk/nextjs/server', () => ({ auth: { protect: vi.fn() } }))

it('keeps the search and the filters of an old address', async () => {
  await PcProcessedListingsPage({
    searchParams: Promise.resolve({ search: 'Elden Ring', status: 'REJECTED', page: undefined }),
  })

  expect(redirect).toHaveBeenCalledExactlyOnceWith(
    '/admin/processed-listings?search=Elden+Ring&status=REJECTED&type=pc',
  )
})
