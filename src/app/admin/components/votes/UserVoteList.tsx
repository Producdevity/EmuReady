import { z } from 'zod'
import { AdminListView, AdminToolbar } from '@/components/admin'
import { FilterSelect, List } from '@/components/ui'
import { useAdminFilters, useAdminTable, useSortSelect } from '@/hooks/admin'
import { api } from '@/lib/api'
import { ListingType } from '@/schemas/common'
import { VoteSortField } from '@/schemas/voteInvestigation'
import { Prisma } from '@orm'
import { VoteRow } from './VoteRow'

const PAGE_SIZE = 20

const FiltersSchema = z.object({
  vote: z.enum(['up', 'down']).nullable().catch(null),
  type: ListingType.nullable().catch(null),
})

const VOTE_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'up', label: 'Yes' },
  { value: 'down', label: 'No' },
] as const
const TYPE_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'handheld', label: 'Handheld' },
  { value: 'pc', label: 'PC' },
] as const
const SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'Newest' },
  { value: 'createdAt:asc', label: 'Oldest' },
  { value: 'listingTitle:asc', label: 'Game, A to Z' },
  { value: 'value:asc', label: 'No votes first' },
  { value: 'value:desc', label: 'Yes votes first' },
]

interface Props {
  userId: string
}

/** Every vote of a user on Handheld and PC Reports, with the votes that are not counted. */
export function UserVoteList(props: Props) {
  const table = useAdminTable({
    sortFields: VoteSortField.options,
    defaultSortField: 'createdAt',
    defaultSortDirection: Prisma.SortOrder.desc,
    defaultLimit: PAGE_SIZE,
    enableUrlState: false,
  })
  const { filters, setFilter } = useAdminFilters(table, FiltersSchema)
  const sort = useSortSelect(table, VoteSortField.options)
  const query = api.voteInvestigation.getUserVotes.useQuery(
    {
      userId: props.userId,
      page: table.page,
      limit: table.limit,
      search: table.debouncedSearch || undefined,
      voteType: filters.vote ?? 'all',
      listingType: filters.type ?? 'all',
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
      includeNullified: true,
    },
    { placeholderData: (previous) => previous },
  )
  const isFiltered = Boolean(table.debouncedSearch || filters.vote || filters.type)

  return (
    <>
      <AdminToolbar
        search={{
          value: table.search,
          onChange: table.setSearch,
          label: 'Search game, emulator or hardware',
        }}
      >
        <FilterSelect
          label="Vote"
          options={VOTE_OPTIONS}
          value={filters.vote ?? ''}
          onChange={(vote) => setFilter('vote', vote || null)}
        />
        <FilterSelect
          label="Type"
          options={TYPE_OPTIONS}
          value={filters.type ?? ''}
          onChange={(type) => setFilter('type', type || null)}
        />
        <FilterSelect label="Sort" options={SORT_OPTIONS} {...sort} />
      </AdminToolbar>
      <AdminListView
        rows={query.data?.items}
        query={query}
        pagination={query.data?.pagination}
        onPageChange={table.setPage}
        empty={
          isFiltered
            ? { title: 'No votes found', detail: 'Try another search or filter.' }
            : { title: 'No votes yet' }
        }
      >
        {(votes) => (
          <List surface="flat">
            {votes.map((vote) => (
              <VoteRow
                key={vote.id}
                vote={vote}
                context={
                  vote.authorId
                    ? `Report by ${vote.authorName ?? 'a user without a name'}`
                    : 'Report of a deleted user'
                }
              />
            ))}
          </List>
        )}
      </AdminListView>
    </>
  )
}
