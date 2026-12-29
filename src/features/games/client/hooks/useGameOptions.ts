import { getQueryKey } from '@trpc/react-query'
import { type RemoteOptions, type SelectOption } from '@/components/ui/form/combobox/types'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { ApprovalStatus } from '@orm'

type GameSummary = RouterOutput['games']['get']['games'][number]

export interface GameChoice extends Pick<GameSummary, 'id' | 'title' | 'status'> {
  system: Pick<GameSummary['system'], 'id' | 'name'>
  imageUrl?: string | null
  boxartUrl?: string | null
}

export interface GameOption extends SelectOption {
  game: GameChoice
}

export function toGameOption(game: GameChoice): GameOption {
  return {
    id: game.id,
    name: game.title,
    description:
      game.status === ApprovalStatus.PENDING
        ? `${game.system.name}, pending approval`
        : game.system.name,
    picture: { kind: 'cover', src: getGameImageUrl(game) },
    game,
  }
}

export function useGameOptions(): RemoteOptions<GameOption> {
  const utils = api.useUtils()

  return {
    queryKey: getQueryKey(api.games.get),
    minSearchLength: 2,
    loadPage: async (input) => {
      const page = await utils.client.games.get.query({ ...input, listingFilter: 'all' })
      return { options: page.games.map(toGameOption), hasMore: page.pagination.hasNextPage }
    },
  }
}
