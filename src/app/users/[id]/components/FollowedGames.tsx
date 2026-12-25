import { keepPreviousData } from '@tanstack/react-query'
import { Cover, ListRow } from '@/components/ui'
import { api } from '@/lib/api'
import { SearchableList } from './SearchableList'
import { useSearchableList } from './useSearchableList'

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
    <SearchableList list={list} query={query} emptyText="Follows no games yet">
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
