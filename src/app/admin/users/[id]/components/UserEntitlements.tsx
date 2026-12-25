import { Plus } from 'lucide-react'
import { useState } from 'react'
import { AddEntitlementDialog } from '@/app/admin/entitlements/components/AddEntitlementDialog'
import { SOURCE_NAMES } from '@/app/admin/entitlements/entitlement'
import { useEntitlementActions } from '@/app/admin/entitlements/useEntitlementActions'
import { type AdminUser } from '@/app/admin/users/user'
import { getUserName } from '@/app/admin/utils/user-name'
import { AdminListView } from '@/components/admin'
import { Button, List, ListRow, LocalizedDate, Section } from '@/components/ui'
import { api } from '@/lib/api'
import { EntitlementStatus } from '@orm'

interface Props {
  user: AdminUser
}

export function UserEntitlements(props: Props) {
  const { user } = props
  const name = getUserName(user)
  const [isAdding, setIsAdding] = useState(false)
  const { revoke, restore } = useEntitlementActions()
  const query = api.adminEntitlements.listByUser.useQuery({ userId: user.id })

  return (
    <Section
      title="Entitlements"
      actions={
        <Button
          variant="secondary"
          size="sm"
          icon={Plus}
          aria-label="Add entitlement"
          onClick={() => setIsAdding(true)}
        >
          Add
        </Button>
      }
    >
      <AdminListView
        rows={query.data}
        query={query}
        skeletonRows={1}
        empty={{ title: 'No entitlements yet' }}
      >
        {(entitlements) => (
          <List>
            {entitlements.map((entitlement) => {
              const isActive = entitlement.status === EntitlementStatus.ACTIVE
              const source = SOURCE_NAMES[entitlement.source]
              return (
                <ListRow
                  key={entitlement.id}
                  title={source}
                  detail={
                    <>
                      {entitlement.referenceId && <span>{entitlement.referenceId}, </span>}
                      {!isActive && <span>revoked </span>}
                      <LocalizedDate
                        date={
                          isActive
                            ? entitlement.grantedAt
                            : (entitlement.revokedAt ?? entitlement.grantedAt)
                        }
                        format="date"
                      />
                    </>
                  }
                  trailing={
                    <Button
                      variant="secondary"
                      size="sm"
                      aria-label={`${isActive ? 'Revoke' : 'Restore'} ${source}`}
                      onClick={() =>
                        void (isActive ? revoke(entitlement.id, name) : restore(entitlement.id))
                      }
                    >
                      {isActive ? 'Revoke' : 'Restore'}
                    </Button>
                  }
                />
              )
            })}
          </List>
        )}
      </AdminListView>
      {isAdding && (
        <AddEntitlementDialog user={{ id: user.id, name }} onClose={() => setIsAdding(false)} />
      )}
    </Section>
  )
}
