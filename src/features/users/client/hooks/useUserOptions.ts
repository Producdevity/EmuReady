import { getQueryKey } from '@trpc/react-query'
import { type RemoteOptions, type SelectOption } from '@/components/ui/form/combobox/types'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { formatUserRole } from '@/utils/format'
import { type Role } from '@orm'

type UserSummary = RouterOutput['users']['searchUsers'][number]

export interface UserOption extends SelectOption {
  user: UserSummary
}

/** For staff screens: finds users by name or email. */
export function useUserOptions(minRole?: Role): RemoteOptions<UserOption> {
  const utils = api.useUtils()

  return {
    queryKey: [...getQueryKey(api.users.searchUsers), { minRole }],
    minSearchLength: 2,
    loadPage: async (input) => {
      const users = await utils.client.users.searchUsers.query({
        query: input.search,
        limit: input.limit,
        minRole,
      })
      return {
        options: users.map((user) => ({
          id: user.id,
          name: user.name ?? user.email,
          description: [user.name && user.email, formatUserRole(user.role)]
            .filter(Boolean)
            .join(', '),
          user,
        })),
        hasMore: false,
        notice:
          users.length === input.limit
            ? `Showing the first ${input.limit} users. Type more to narrow the list.`
            : undefined,
      }
    },
  }
}
