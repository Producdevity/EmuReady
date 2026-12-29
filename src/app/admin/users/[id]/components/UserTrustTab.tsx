import { useState } from 'react'
import { TrustChange } from '@/app/admin/components/TrustChange'
import { AdminListView } from '@/components/admin'
import { List, ListRow, LocalizedDate } from '@/components/ui'
import { api } from '@/lib/api'
import { TRUST_ACTIONS } from '@/lib/trust/config'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import { ChangeTrustForm } from './ChangeTrustForm'

const PAGE_SIZE = 12

interface Props {
  user: { id: string; name: string }
}

export function UserTrustTab(props: Props) {
  const { user } = props
  const [page, setPage] = useState(1)
  const viewer = api.users.me.useQuery().data
  const query = api.users.getUserById.useQuery(
    { userId: user.id, trustActionsPage: page, trustActionsLimit: PAGE_SIZE },
    { placeholderData: (previous) => previous },
  )
  const log = query.data?.trustActionLogs

  return (
    <>
      {roleIncludesRole(viewer?.role, Role.SUPER_ADMIN) && <ChangeTrustForm user={user} />}
      <AdminListView
        rows={log?.items}
        query={query}
        pagination={log?.pagination}
        onPageChange={setPage}
        empty={{ title: 'No trust changes yet' }}
      >
        {(entries) => (
          <List surface="flat">
            {entries.map((entry) => (
              <ListRow
                key={entry.id}
                title={TRUST_ACTIONS[entry.action].description}
                detail={<LocalizedDate date={entry.createdAt} format="dateTime" />}
                trailing={<TrustChange points={entry.weight} />}
              />
            ))}
          </List>
        )}
      </AdminListView>
    </>
  )
}
