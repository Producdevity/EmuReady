'use client'

import { KeyRound, Plus } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { AdminPage } from '@/components/admin'
import { Button, SegmentedTabs } from '@/components/ui'
import { POLLING_INTERVALS } from '@/data/constants'
import { ApiClientUsageCard } from '@/features/api-access/client-usage/client/admin/ApiClientUsageCard'
import { useUrlParams } from '@/hooks/useUrlParams'
import { api } from '@/lib/api'
import { roleIncludesRole } from '@/utils/permission-system'
import { pluralize } from '@/utils/text'
import { Role } from '@orm'
import { type NewKey } from './api-key'
import { AddKeyDialog } from './components/AddKeyDialog'
import { KeysTable } from './components/KeysTable'
import { NewKeyNotice } from './components/NewKeyNotice'

const TABS = [
  { id: 'keys', label: 'Keys' },
  { id: 'usage', label: 'Usage' },
] as const

export default function ApiAccessClientPage() {
  const { params, changeParams } = useUrlParams()
  const isSuperAdmin = roleIncludesRole(api.users.me.useQuery().data?.role, Role.SUPER_ADMIN)
  const stats = api.apiKeys.adminStats.useQuery(undefined, {
    refetchInterval: POLLING_INTERVALS.LONG,
  })
  const [isAdding, setIsAdding] = useState(false)
  const [newKey, setNewKey] = useState<NewKey | null>(null)
  const tab = params.get('tab') === 'usage' ? 'usage' : 'keys'

  return (
    <AdminPage
      title="API access"
      actions={
        <>
          <SegmentedTabs
            tabs={TABS}
            activeTab={tab}
            onTabChange={(next) =>
              changeParams((nextParams) => {
                if (next === 'usage') nextParams.set('tab', next)
                else nextParams.delete('tab')
              })
            }
          />
          <Button asChild variant="secondary" icon={KeyRound}>
            <Link href={ADMIN_ROUTES.API_ACCESS_DEV}>Your keys</Link>
          </Button>
          <Button icon={Plus} onClick={() => setIsAdding(true)}>
            Add key
          </Button>
        </>
      }
      facts={
        tab === 'usage' || stats.isError
          ? undefined
          : [
              { value: stats.data?.total, label: pluralize('key', stats.data?.total) },
              { value: stats.data?.active, label: 'active' },
              { value: stats.data?.system, label: pluralize('system key', stats.data?.system) },
              {
                value: stats.data?.recentRequests,
                label: `${pluralize('request', stats.data?.recentRequests)} in 24 hours`,
              },
            ]
      }
    >
      {newKey && <NewKeyNotice key={newKey.id} newKey={newKey} onDone={() => setNewKey(null)} />}
      {tab === 'usage' ? (
        <ApiClientUsageCard />
      ) : (
        <KeysTable canChangeSystemKeys={isSuperAdmin} onNewKey={setNewKey} />
      )}
      {isAdding && (
        <AddKeyDialog
          canAddSystemKey={isSuperAdmin}
          onClose={() => setIsAdding(false)}
          onAdded={setNewKey}
        />
      )}
    </AdminPage>
  )
}
