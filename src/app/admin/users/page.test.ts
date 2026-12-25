import { beforeEach, expect, it, vi } from 'vitest'
import { TEST_USER_ID } from '@/test/admin-users'
import AdminUsersPage from './page'

const redirect = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ redirect }))
vi.mock('@clerk/nextjs/server', () => ({ auth: { protect: vi.fn() } }))
vi.mock('./AdminUsersClientPage', () => ({ default: () => null }))

beforeEach(() => redirect.mockClear())

const open = (searchParams: Record<string, string>) =>
  AdminUsersPage({ searchParams: Promise.resolve(searchParams) })

it.each([
  [undefined, ''],
  ['listings', ''],
  ['votes', '?tab=votes'],
  ['trustActions', '?tab=trust'],
  ['reports', '?tab=flags'],
  ['social', '?tab=people'],
  ['bookmarksFollows', '?tab=saved'],
])('sends old links with the tab %s to the record of the user', async (tab, query) => {
  await open({ userId: TEST_USER_ID, ...(tab ? { tab } : {}) })
  expect(redirect).toHaveBeenCalledExactlyOnceWith(`/admin/users/${TEST_USER_ID}${query}`)
})

it('shows the list otherwise', async () => {
  await open({ userId: 'nobody', search: 'kofi' })
  expect(redirect).not.toHaveBeenCalled()
})
