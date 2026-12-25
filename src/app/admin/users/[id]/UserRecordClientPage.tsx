'use client'

import { Ban, Copy, ExternalLink, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { UserDialog, type UserDialogKind } from '@/app/admin/users/components/UserDialog'
import { useAdminUser } from '@/app/admin/users/useAdminUser'
import { getUserActions } from '@/app/admin/users/user'
import { UserRecordTab } from '@/app/admin/users/user-record-tabs'
import { getUserName } from '@/app/admin/utils/user-name'
import { AdminErrorState, AdminPage } from '@/components/admin'
import {
  AsideLayout,
  Avatar,
  Badge,
  Button,
  EmptyState,
  FilterSelect,
  ListSkeleton,
  LocalizedDate,
  SegmentedTabs,
} from '@/components/ui'
import { useUrlParams } from '@/hooks/useUrlParams'
import { api } from '@/lib/api'
import { copyToClipboard } from '@/utils/copyToClipboard'
import getErrorMessage from '@/utils/getErrorMessage'
import { ActiveBanNotice } from './components/ActiveBanNotice'
import { UserFlagsTab } from './components/UserFlagsTab'
import { UserPeopleTab } from './components/UserPeopleTab'
import { UserReportsTab } from './components/UserReportsTab'
import { UserSavedTab } from './components/UserSavedTab'
import { UserSummary } from './components/UserSummary'
import { UserTrustTab } from './components/UserTrustTab'
import { UserVotesTab } from './components/UserVotesTab'

const BACK = { href: ADMIN_ROUTES.USERS, label: 'Users' }

const TABS: { id: UserRecordTab; label: string }[] = [
  { id: 'reports', label: 'Reports' },
  { id: 'votes', label: 'Votes' },
  { id: 'trust', label: 'Trust' },
  { id: 'flags', label: 'Flags' },
  { id: 'people', label: 'People' },
  { id: 'saved', label: 'Saved' },
]
const TAB_OPTIONS = TABS.map((tab) => ({ value: tab.id, label: tab.label }))

interface Props {
  userId: string
}

export default function UserRecordClientPage(props: Props) {
  const router = useRouter()
  const { params, changeParams } = useUrlParams()
  const tab = UserRecordTab.catch('reports').parse(params.get('tab'))
  const [dialog, setDialog] = useState<UserDialogKind | null>(null)
  const viewer = api.users.me.useQuery().data
  const userQuery = useAdminUser(props.userId)
  const user = userQuery.data

  function openTab(next: UserRecordTab) {
    changeParams(
      (address) => {
        if (next === 'reports') address.delete('tab')
        else address.set('tab', next)
      },
      { push: true },
    )
  }

  if (!user) {
    return (
      <AdminPage title="User" back={BACK}>
        {userQuery.error ? (
          <AdminErrorState
            message={getErrorMessage(userQuery.error)}
            onRetry={() => void userQuery.refetch()}
          />
        ) : user === null ? (
          <EmptyState title="User not found" detail="The account may have been deleted." />
        ) : (
          <ListSkeleton rows={6} />
        )}
      </AdminPage>
    )
  }

  const name = getUserName(user)
  const can = getUserActions(viewer, user)

  return (
    <AdminPage
      title={name}
      back={BACK}
      leading={<Avatar name={name} src={user.profileImage} size="lg" />}
      subtitle={
        <>
          {user.email}, joined <LocalizedDate date={user.createdAt} format="monthYear" />
        </>
      }
      badge={user.isBanned && <Badge variant="danger">Banned</Badge>}
      actions={
        <>
          <Button
            variant="secondary"
            size="sm"
            icon={Copy}
            onClick={() => copyToClipboard(user.id, 'the ID')}
          >
            Copy ID
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link href={`/users/${user.id}`} target="_blank">
              <ExternalLink aria-hidden />
              View public page
            </Link>
          </Button>
          {can.canBan && (
            <Button variant="danger" size="sm" icon={Ban} onClick={() => setDialog('ban')}>
              Ban user
            </Button>
          )}
          {can.canDelete && (
            <Button variant="danger" size="sm" icon={Trash2} onClick={() => setDialog('delete')}>
              Delete user
            </Button>
          )}
        </>
      }
    >
      {user.isBanned && <ActiveBanNotice userId={user.id} />}
      <AsideLayout
        from="xl"
        aside={
          <UserSummary
            user={user}
            can={can}
            onChange={setDialog}
            onShowTrust={() => openTab('trust')}
          />
        }
      >
        <SegmentedTabs
          tabs={TABS}
          activeTab={tab}
          onTabChange={openTab}
          className="max-desk:hidden"
        />
        <FilterSelect
          label="Show"
          options={TAB_OPTIONS}
          value={tab}
          onChange={openTab}
          className="w-full desk:hidden"
        />
        {tab === 'reports' && <UserReportsTab userId={user.id} />}
        {tab === 'votes' && <UserVotesTab user={{ id: user.id, name }} />}
        {tab === 'trust' && <UserTrustTab user={{ id: user.id, name }} />}
        {tab === 'flags' && <UserFlagsTab userId={user.id} />}
        {tab === 'people' && <UserPeopleTab userId={user.id} />}
        {tab === 'saved' && <UserSavedTab userId={user.id} />}
      </AsideLayout>
      {dialog && (
        <UserDialog
          kind={dialog}
          user={user}
          onClose={() => setDialog(null)}
          onDeleted={() => router.push(ADMIN_ROUTES.USERS)}
        />
      )}
    </AdminPage>
  )
}
