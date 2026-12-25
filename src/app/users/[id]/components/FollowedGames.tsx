import { keepPreviousData } from '@tanstack/react-query'
import { SearchableList } from '@/components/social/SearchableList'
import { useSearchableList } from '@/components/social/useSearchableList'
import { Cover, ListRow } from '@/components/ui'
import { api } from '@/lib/api'
import { formatCountLabel } from '@/utils/text'

interface Props {
  userId: string
}

export function FollowedGames(props: Props) {
  const list = useSearchableList()
  const query = api.gameFollows.getFollowedGames.useQuery(
    { userId: props.userId, ...list.input },
    { placeholderData: keepPreviousData },
  )

  return (
    <SearchableList
      surface="flat"
      list={list}
      query={query}
      searchLabel="Search games"
      emptyText="Follows no games yet"
    >
      {query.data?.visibility === 'visible' &&
        query.data.items.map(({ id, game }) => {
          const reports = formatCountLabel('report', game._count.listings + game._count.pcListings)
          return (
            <ListRow
              key={id}
              href={`/games/${game.id}`}
              leading={<Cover title={game.title} src={game.imageUrl} size="sm" />}
              title={game.title}
              detail={`${game.system.name}, ${reports}`}
            />
          )
        })}
    </SearchableList>
  )
}
