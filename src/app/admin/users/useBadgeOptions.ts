import { getQueryKey } from '@trpc/react-query'
import { type RemoteOptions, type SelectOption } from '@/components/ui/form/combobox/types'
import { api } from '@/lib/api'

/** The badges that can be given to a user. */
export function useBadgeOptions(): RemoteOptions<SelectOption> {
  const utils = api.useUtils()

  return {
    queryKey: getQueryKey(api.badges.get),
    loadPage: async (input) => {
      const page = await utils.client.badges.get.query({ ...input, isActive: true })
      return {
        options: page.badges.map((badge) => ({
          id: badge.id,
          name: badge.name,
          description: badge.description ?? undefined,
        })),
        hasMore: page.pagination.hasNextPage,
      }
    },
  }
}
