import { useState } from 'react'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { AdminListView, AdminToolbar } from '@/components/admin'
import { Avatar, List, ListRow, LocalizedDate, SegmentedTabs } from '@/components/ui'
import { useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { type RouterInput } from '@/types/trpc'
import { formatUserRole } from '@/utils/format'
import { SocialActivity } from './SocialActivity'

type Section = RouterInput['users']['adminGetSocialList']['section']

const PAGE_SIZE = 10

const EMPTY_TITLES: Record<Section, string> = {
  followers: 'No followers yet',
  following: 'Does not follow anyone',
  friends: 'No friends yet',
  blocked: 'Has not blocked anyone',
}

interface Props {
  userId: string
}

export function UserPeopleTab(props: Props) {
  const [section, setSection] = useState<Section>('followers')
  const table = useAdminTable({ sortFields: [], defaultLimit: PAGE_SIZE, enableUrlState: false })
  const overview = api.users.getSocialOverview.useQuery({ userId: props.userId }).data
  const query = api.users.adminGetSocialList.useQuery(
    {
      userId: props.userId,
      section,
      search: table.debouncedSearch || undefined,
      page: table.page,
      limit: PAGE_SIZE,
    },
    { placeholderData: (previous) => previous },
  )
  const counts = overview?.counts

  return (
    <>
      {overview && <SocialActivity overview={overview} />}
      <SegmentedTabs
        tabs={[
          { id: 'followers', label: 'Followers', count: counts?.followers ?? undefined },
          { id: 'following', label: 'Following', count: counts?.following ?? undefined },
          { id: 'friends', label: 'Friends', count: counts?.friends },
          { id: 'blocked', label: 'Blocked', count: counts?.blocking },
        ]}
        activeTab={section}
        onTabChange={(next) => {
          setSection(next)
          table.resetFilters()
        }}
      />
      <AdminToolbar
        search={{ value: table.search, onChange: table.setSearch, label: 'Search name' }}
      />
      <AdminListView
        rows={query.data?.items}
        query={query}
        pagination={query.data?.pagination}
        onPageChange={table.setPage}
        empty={{ title: table.debouncedSearch ? 'No people found' : EMPTY_TITLES[section] }}
      >
        {(items) => (
          <List surface="flat">
            {items.map(({ id, user, date }) => (
              <ListRow
                key={id}
                href={`${ADMIN_ROUTES.USERS}/${user.id}`}
                title={user.name ?? 'Unnamed user'}
                leading={<Avatar name={user.name} src={user.profileImage} />}
                detail={
                  <>
                    {`${formatUserRole(user.role)}, trust ${user.trustScore.toLocaleString('en')}, since `}
                    <LocalizedDate date={date} format="date" />
                  </>
                }
              />
            ))}
          </List>
        )}
      </AdminListView>
    </>
  )
}
