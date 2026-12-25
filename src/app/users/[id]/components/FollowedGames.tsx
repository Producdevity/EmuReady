import { keepPreviousData } from '@tanstack/react-query'
import { SearchableList } from '@/components/social/SearchableList'
import { useSearchableList } from '@/components/social/useSearchableList'
import { Cover, ListRow } from '@/components/ui'
import { api } from '@/lib/api'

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
    <SearchableList surface="flat" list={list} query={query} emptyText="Follows no games yet">
      {query.data?.visibility === 'visible' &&
        query.data.items.map((item) => (
          <ListRow
            key={item.id}
            href={`/games/${item.game.id}`}
            leading={<Cover title={item.game.title} src={item.game.imageUrl} size="sm" />}
            title={item.game.title}
            detail={item.game.system.name}
          />
        ))}
    </SearchableList>
  )
}
