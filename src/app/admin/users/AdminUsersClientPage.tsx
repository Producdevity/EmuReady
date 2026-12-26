'use client'

import { Ban, Copy, Award, Trash2, UserCog } from 'lucide-react'
import { useState } from 'react'
import * as z from 'zod'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { getUserName } from '@/app/admin/utils/user-name'
import {
  type AdminColumn,
  AdminPage,
  AdminTableView,
  type AdminTitleColumn,
} from '@/components/admin'
import { EmailText } from '@/components/admin/EmailText'
import {
  ActionMenuItem,
  Avatar,
  Badge,
  FilterSelect,
  LocalizedDate,
  type SelectChoice,
} from '@/components/ui'
import storageKeys from '@/data/storageKeys'
import { UserSortField } from '@/features/users/shared/user.schemas'
import { useAdminFilters, useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { copyToClipboard } from '@/utils/copyToClipboard'
import { formatUserRole } from '@/utils/format'
import { ROLE_HIERARCHY } from '@/utils/permission-system'
import { pluralize } from '@/utils/text'
import { Role } from '@orm'
import { UserDialog, type UserDialogKind } from './components/UserDialog'
import { type AdminUser, getUserActions } from './user'

const FiltersSchema = z.object({
  role: z.enum(Role).nullable().catch(null),
  status: z.enum(['active', 'banned']).nullable().catch(null),
})

const ROLE_OPTIONS: SelectChoice<Role | ''>[] = [
  { value: '', label: 'All' },
  ...ROLE_HIERARCHY.map((value) => ({ value, label: formatUserRole(value) })),
]
const STATUS_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'banned', label: 'Banned' },
] as const

const TITLE_COLUMN: AdminTitleColumn<AdminUser> = {
  key: 'user',
  label: 'User',
  width: 11,
  grow: 1.5,
  sortField: 'name',
  getTitle: (user) => ({
    title: getUserName(user),
    leading: <Avatar name={getUserName(user)} src={user.profileImage} />,
    href: `${ADMIN_ROUTES.USERS}/${user.id}`,
  }),
}

const COLUMNS: AdminColumn<AdminUser>[] = [
  {
    key: 'email',
    label: 'Email',
    width: 13,
    grow: 1,
    sortField: 'email',
    isOptional: true,
    render: (user) => <EmailText email={user.email} />,
  },
  {
    key: 'role',
    label: 'Role',
    width: 7.5,
    sortField: 'role',
    inRow: 'detail',
    render: (user) => formatUserRole(user.role),
  },
  {
    key: 'reports',
    label: 'Reports',
    width: 5.5,
    sortField: 'listingsCount',
    render: (user) => user._count.listings.toLocaleString('en'),
  },
  {
    key: 'votes',
    label: 'Votes',
    width: 5,
    sortField: 'votesCount',
    isOptional: true,
    render: (user) => user._count.votes.toLocaleString('en'),
  },
  {
    key: 'comments',
    label: 'Comments',
    width: 6.5,
    sortField: 'commentsCount',
    isOptional: true,
    render: (user) => user._count.comments.toLocaleString('en'),
  },
  {
    key: 'followers',
    label: 'Followers',
    width: 6,
    sortField: 'followersCount',
    isOptional: true,
    render: (user) => user._count.followers.toLocaleString('en'),
  },
  {
    key: 'following',
    label: 'Following',
    width: 6,
    sortField: 'followingCount',
    isOptional: true,
    render: (user) => user._count.following.toLocaleString('en'),
  },
  {
    key: 'trust',
    label: 'Trust',
    width: 5.5,
    sortField: 'trustScore',
    render: (user) => user.trustScore.toLocaleString('en'),
  },
  {
    key: 'joined',
    label: 'Joined',
    width: 7.5,
    sortField: 'createdAt',
    inRow: 'detail',
    render: (user) => <LocalizedDate date={user.createdAt} format="date" />,
  },
  {
    key: 'status',
    label: 'Status',
    width: 6,
    inRow: 'trailing',
    render: (user) =>
      user.isBanned ? (
        <Badge variant="danger">Banned</Badge>
      ) : (
        <span className="text-soft">Active</span>
      ),
  },
]

export default function AdminUsersClientPage() {
  const table = useAdminTable({
    sortFields: UserSortField.options,
    defaultSortField: 'createdAt',
    defaultSortDirection: 'desc',
  })
  const { filters, setFilter, clearAll } = useAdminFilters(table, FiltersSchema)
  const [dialog, setDialog] = useState<{ kind: UserDialogKind; user: AdminUser } | null>(null)
  const viewer = api.users.me.useQuery().data
  const stats = api.users.stats.useQuery().data
  const query = api.users.get.useQuery(
    {
      search: table.debouncedSearch || undefined,
      role: filters.role ?? undefined,
      isBanned: filters.status ? filters.status === 'banned' : undefined,
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
      page: table.page,
      limit: table.limit,
    },
    { placeholderData: (previous) => previous },
  )
  const isFiltered = Boolean(table.debouncedSearch || filters.role || filters.status)

  return (
    <AdminPage
      title="Users"
      facts={[
        { value: stats?.total, label: pluralize('user', stats?.total) },
        { value: stats?.byRole.author, label: pluralize('author', stats?.byRole.author) },
        { value: stats?.byRole.developer, label: pluralize('developer', stats?.byRole.developer) },
        { value: stats?.byRole.moderator, label: pluralize('moderator', stats?.byRole.moderator) },
        { value: stats && stats.byRole.admin + stats.byRole.superAdmin, label: 'admins' },
        { value: stats?.bannedUsers, label: 'banned' },
      ]}
    >
      <AdminTableView
        label="Users"
        table={table}
        titleColumn={TITLE_COLUMN}
        columns={COLUMNS}
        columnsStorageKey={storageKeys.columnVisibility.adminUsers}
        searchLabel="Search name, email or ID"
        filters={
          <>
            <FilterSelect
              label="Role"
              options={ROLE_OPTIONS}
              value={filters.role ?? ''}
              onChange={(role) => setFilter('role', role || null)}
            />
            <FilterSelect
              label="Status"
              options={STATUS_OPTIONS}
              value={filters.status ?? ''}
              onChange={(status) => setFilter('status', status || null)}
            />
          </>
        }
        clear={{
          isActive: isFiltered,
          onClear: () => {
            table.resetFilters()
            clearAll()
          },
        }}
        rows={query.data?.users}
        getKey={(user) => user.id}
        query={query}
        pagination={query.data?.pagination}
        empty={{ title: 'No users found', detail: 'Try another search or filter.' }}
        getMenuLabel={(user) => `Actions for ${getUserName(user)}`}
        renderMenu={(user) => {
          const can = getUserActions(viewer, user)
          const open = (kind: UserDialogKind) => setDialog({ kind, user })
          return (
            <>
              {can.canChangeRole && (
                <ActionMenuItem icon={UserCog} label="Change role" onSelect={() => open('role')} />
              )}
              {can.canChangeBadges && (
                <ActionMenuItem icon={Award} label="Badges" onSelect={() => open('badges')} />
              )}
              <ActionMenuItem
                icon={Copy}
                label="Copy ID"
                onSelect={() => copyToClipboard(user.id, 'the ID')}
              />
              {can.canBan && (
                <ActionMenuItem icon={Ban} label="Ban user" isDanger onSelect={() => open('ban')} />
              )}
              {can.canDelete && (
                <ActionMenuItem
                  icon={Trash2}
                  label="Delete user"
                  isDanger
                  onSelect={() => open('delete')}
                />
              )}
            </>
          )
        }}
      />
      {dialog && <UserDialog {...dialog} onClose={() => setDialog(null)} />}
    </AdminPage>
  )
}
