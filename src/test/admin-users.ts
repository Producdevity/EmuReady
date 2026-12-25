import { type RouterOutput } from '@/types/trpc'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'

type AdminUser = RouterOutput['users']['get']['users'][number]

export const TEST_USER_ID = '11111111-1111-4111-8111-111111111111'

export function createAdminUser(overrides: Partial<AdminUser> = {}): AdminUser {
  return {
    id: TEST_USER_ID,
    name: 'kofi',
    email: 'kofi@emuready.test',
    profileImage: null,
    role: Role.USER,
    trustScore: 120,
    createdAt: new Date('2026-03-01'),
    isBanned: false,
    _count: { listings: 86, votes: 31, comments: 4, followers: 2, following: 1 },
    ...overrides,
  }
}

export const onePage = (total: number) => ({ total, pages: 1, page: 1, limit: 20 })

export function createViewer(role: Role, permissions: string[] = Object.values(PERMISSIONS)) {
  return {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Osei',
    email: 'osei@emuready.test',
    role,
    permissions,
  }
}
