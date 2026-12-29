import { api } from '@/lib/api'

export function useAdminUser(userId: string | null) {
  return api.users.get.useQuery(
    { search: userId, limit: 1 },
    { enabled: userId !== null, select: (data) => data.users[0] ?? null },
  )
}
