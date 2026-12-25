import { useState } from 'react'
import { GameCover } from '@/app/admin/components/GameCover'
import { AdminListView, AdminNotice, AdminToolbar } from '@/components/admin'
import { List, ListRow, SegmentedTabs } from '@/components/ui'
import { useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { formatCountLabel } from '@/utils/text'
import { UserReportRow } from './UserReportRow'

const PAGE_SIZE = 10

type Section = 'handheld' | 'pc' | 'games'

interface Props {
  userId: string
}

/** Bookmarked reports and followed games. */
export function UserSavedTab(props: Props) {
  const [section, setSection] = useState<Section>('handheld')
  const table = useAdminTable({ sortFields: [], defaultLimit: PAGE_SIZE, enableUrlState: false })
  const input = {
    userId: props.userId,
    page: table.page,
    limit: PAGE_SIZE,
    search: table.debouncedSearch || undefined,
  }
  const options = (id: Section) => ({ enabled: section === id })
  const handheldQuery = api.bookmarks.getListingBookmarks.useQuery(input, options('handheld'))
  const pcQuery = api.bookmarks.getPcListingBookmarks.useQuery(input, options('pc'))
  const gamesQuery = api.gameFollows.getFollowedGames.useQuery(input, options('games'))
  const bookmarkCounts = api.bookmarks.getCounts.useQuery({ userId: props.userId }).data
  const gameCount = api.gameFollows.getGameFollowCount.useQuery({ userId: props.userId }).data
  const bookmarks = bookmarkCounts?.visibility === 'visible' ? bookmarkCounts.counts : undefined
  const games = gameCount?.visibility === 'visible' ? gameCount.counts : undefined
  const isSearching = Boolean(table.debouncedSearch)

  if (bookmarkCounts?.visibility === 'hidden' || gameCount?.visibility === 'hidden') {
    return <AdminNotice title="This user does not share what they saved." />
  }

  return (
    <>
      <SegmentedTabs
        tabs={[
          { id: 'handheld', label: 'Handheld', count: bookmarks?.listingBookmarks },
          { id: 'pc', label: 'PC', count: bookmarks?.pcListingBookmarks },
          { id: 'games', label: 'Games', count: games?.followedGames },
        ]}
        activeTab={section}
        onTabChange={(next) => {
          setSection(next)
          table.resetFilters()
        }}
      />
      <AdminToolbar
        search={{ value: table.search, onChange: table.setSearch, label: 'Search game' }}
      />
      {section === 'handheld' && (
        <AdminListView
          rows={visibleRows(handheldQuery.data)}
          query={handheldQuery}
          pagination={visiblePagination(handheldQuery.data)}
          onPageChange={table.setPage}
          empty={{ title: isSearching ? 'No reports found' : 'No bookmarked Handheld Reports' }}
        >
          {(rows) => (
            <List surface="flat">
              {rows.map(({ id, listing }) => (
                <UserReportRow
                  key={id}
                  type="handheld"
                  report={listing}
                  hardware={brandedName(listing.device)}
                />
              ))}
            </List>
          )}
        </AdminListView>
      )}
      {section === 'pc' && (
        <AdminListView
          rows={visibleRows(pcQuery.data)}
          query={pcQuery}
          pagination={visiblePagination(pcQuery.data)}
          onPageChange={table.setPage}
          empty={{ title: isSearching ? 'No reports found' : 'No bookmarked PC Reports' }}
        >
          {(rows) => (
            <List surface="flat">
              {rows.map(({ id, pcListing }) => (
                <UserReportRow
                  key={id}
                  type="pc"
                  report={pcListing}
                  hardware={`${brandedName(pcListing.cpu)}, ${graphicsLabel(pcListing.gpu)}`}
                />
              ))}
            </List>
          )}
        </AdminListView>
      )}
      {section === 'games' && (
        <AdminListView
          rows={visibleRows(gamesQuery.data)}
          query={gamesQuery}
          pagination={visiblePagination(gamesQuery.data)}
          onPageChange={table.setPage}
          empty={{ title: isSearching ? 'No games found' : 'Does not follow any games' }}
        >
          {(rows) => (
            <List surface="flat">
              {rows.map(({ id, game }) => (
                <ListRow
                  key={id}
                  href={`/games/${game.id}`}
                  title={game.title}
                  leading={<GameCover game={game} />}
                  detail={[
                    game.system?.name,
                    formatCountLabel('report', game._count.listings + game._count.pcListings),
                  ]
                    .filter(Boolean)
                    .join(', ')}
                />
              ))}
            </List>
          )}
        </AdminListView>
      )}
    </>
  )
}

type SavedPage<TRow, TPagination> =
  { visibility: 'visible'; items: TRow[]; pagination: TPagination } | { visibility: 'hidden' }

function visibleRows<TRow, TPagination>(page: SavedPage<TRow, TPagination> | undefined) {
  return page?.visibility === 'visible' ? page.items : undefined
}

function visiblePagination<TRow, TPagination>(page: SavedPage<TRow, TPagination> | undefined) {
  return page?.visibility === 'visible' ? page.pagination : undefined
}
