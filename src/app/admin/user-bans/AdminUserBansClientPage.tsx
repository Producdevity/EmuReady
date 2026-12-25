'use client'

import { Archive, Ban, Check, Eye, User } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { getUserName } from '@/app/admin/utils/user-name'
import {
  type AdminColumn,
  AdminPage,
  AdminTableView,
  type AdminTitleColumn,
} from '@/components/admin'
import {
  ActionMenuItem,
  ActionMenuLink,
  Avatar,
  Button,
  FilterSelect,
  LocalizedDate,
  type SelectChoice,
} from '@/components/ui'
import storageKeys from '@/data/storageKeys'
import { useAdminFilters, useAdminTable } from '@/hooks/admin'
import { useUrlParams } from '@/hooks/useUrlParams'
import { api } from '@/lib/api'
import { UserBanSortField, UserBanStatus } from '@/schemas/userBan'
import { canBanUser, hasPermission, PERMISSIONS, roleIncludesRole } from '@/utils/permission-system'
import { Prisma, Role } from '@orm'
import { BAN_STATES, type UserBan } from './ban'
import { ArchiveBanDialog } from './components/ArchiveBanDialog'
import { BanDetailsDialog } from './components/BanDetailsDialog'
import { BanStateBadge } from './components/BanStateBadge'
import { BanUserDialog } from './components/BanUserDialog'
import { LiftBanDialog } from './components/LiftBanDialog'

const FiltersSchema = z.object({
  status: z
    .enum([...UserBanStatus.options, 'all'])
    .nullable()
    .catch(null),
})
const BanRequestSchema = z.object({
  action: z.literal('ban'),
  userId: z.uuid().optional().catch(undefined),
})

const STATUS_OPTIONS: SelectChoice<UserBanStatus | 'all'>[] = [
  { value: 'active', label: 'Active' },
  { value: 'permanent', label: BAN_STATES.permanent.label },
  { value: 'temporary', label: BAN_STATES.temporary.label },
  { value: 'expired', label: BAN_STATES.expired.label },
  { value: 'lifted', label: BAN_STATES.lifted.label },
  { value: 'all', label: 'All' },
]

const COLUMNS: AdminColumn<UserBan>[] = [
  {
    key: 'reason',
    label: 'Reason',
    width: 12,
    grow: 1.6,
    sortField: 'reason',
    inRow: 'detail',
    render: ({ reason }) => reason,
  },
  {
    key: 'status',
    label: 'Status',
    width: 7.5,
    inRow: 'trailing',
    render: (ban) => <BanStateBadge ban={ban} />,
  },
  {
    key: 'until',
    label: 'Until',
    width: 7.5,
    sortField: 'expiresAt',
    render: ({ expiresAt }) =>
      expiresAt ? <LocalizedDate date={expiresAt} format="date" /> : 'Never ends',
  },
  {
    key: 'by',
    label: 'By',
    width: 7,
    render: ({ bannedBy }) => bannedBy && getUserName(bannedBy),
  },
  {
    key: 'banned',
    label: 'Banned',
    width: 7.5,
    sortField: 'bannedAt',
    inRow: 'detail',
    render: ({ bannedAt }) => <LocalizedDate date={bannedAt} format="date" />,
  },
]

export default function AdminUserBansClientPage() {
  const { params, changeParams } = useUrlParams()
  const banRequest = BanRequestSchema.safeParse(Object.fromEntries(params)).data
  const table = useAdminTable({
    sortFields: UserBanSortField.options,
    defaultSortField: 'bannedAt',
    defaultSortDirection: Prisma.SortOrder.desc,
  })
  const { filters, setFilter, clearAll } = useAdminFilters(table, FiltersSchema)
  const [dialog, setDialog] = useState<{
    kind: 'details' | 'lift' | 'archive'
    ban: UserBan
  } | null>(null)
  const viewer = api.users.me.useQuery().data
  const stats = api.userBans.stats.useQuery().data
  const status = filters.status ?? 'active'
  const query = api.userBans.get.useQuery(
    {
      search: table.debouncedSearch || undefined,
      status: status === 'all' ? undefined : status,
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
      page: table.page,
      limit: table.limit,
    },
    { placeholderData: (previous) => previous },
  )
  const canManage =
    hasPermission(viewer?.permissions, PERMISSIONS.MANAGE_USER_BANS) &&
    roleIncludesRole(viewer?.role, Role.MODERATOR)
  const canChange = (ban: UserBan) => canManage && canBanUser(viewer?.role, ban.user.role)
  const closeDialog = () => setDialog(null)

  function changeBanRequest(isOpen: boolean) {
    changeParams((next) => {
      next.delete('userId')
      if (isOpen) next.set('action', 'ban')
      else next.delete('action')
    })
  }

  const titleColumn: AdminTitleColumn<UserBan> = {
    key: 'user',
    label: 'User',
    width: 11,
    grow: 1,
    getTitle: (ban) => ({
      title: getUserName(ban.user),
      leading: <Avatar name={getUserName(ban.user)} src={ban.user.profileImage} />,
      onOpen: () => setDialog({ kind: 'details', ban }),
    }),
  }

  return (
    <AdminPage
      title="Bans"
      facts={[
        { value: stats?.active, label: 'active' },
        { value: stats?.permanent, label: 'permanent' },
        { value: stats?.expired, label: 'expired' },
        {
          value: stats && stats.total - stats.permanent - stats.temporary,
          label: 'lifted',
        },
      ]}
      actions={
        canManage && (
          <Button icon={Ban} onClick={() => changeBanRequest(true)}>
            Ban user
          </Button>
        )
      }
    >
      <AdminTableView
        label="Bans"
        table={table}
        titleColumn={titleColumn}
        columns={COLUMNS}
        columnsStorageKey={storageKeys.columnVisibility.adminUserBans}
        searchLabel="Search user or reason"
        filters={
          <FilterSelect
            label="Status"
            options={STATUS_OPTIONS}
            value={status}
            onChange={(value) => setFilter('status', value === 'active' ? null : value)}
          />
        }
        clear={{
          isActive: Boolean(table.debouncedSearch || filters.status),
          onClear: () => {
            table.resetFilters()
            clearAll()
          },
        }}
        rows={query.data?.bans}
        getKey={(ban) => ban.id}
        query={query}
        pagination={query.data?.pagination}
        empty={
          table.debouncedSearch || filters.status
            ? { title: 'No bans found', detail: 'Try another search or filter.' }
            : { title: 'No active bans' }
        }
        getMenuLabel={(ban) => `Actions for the ban of ${getUserName(ban.user)}`}
        renderMenu={(ban) => (
          <>
            <ActionMenuItem
              icon={Eye}
              label="View details"
              onSelect={() => setDialog({ kind: 'details', ban })}
            />
            <ActionMenuLink
              icon={User}
              label="View record"
              href={`${ADMIN_ROUTES.USERS}/${ban.userId}`}
            />
            {ban.isActive && canChange(ban) && (
              <ActionMenuItem
                icon={Check}
                label="Lift ban"
                onSelect={() => setDialog({ kind: 'lift', ban })}
              />
            )}
            {canChange(ban) && roleIncludesRole(viewer?.role, Role.ADMIN) && (
              <ActionMenuItem
                icon={Archive}
                label="Archive"
                isDanger
                onSelect={() => setDialog({ kind: 'archive', ban })}
              />
            )}
          </>
        )}
      />
      {banRequest && canManage && (
        <BanUserDialog
          key={banRequest.userId}
          userId={banRequest.userId}
          onClose={() => changeBanRequest(false)}
        />
      )}
      {dialog?.kind === 'details' && (
        <BanDetailsDialog
          ban={dialog.ban}
          canLift={canChange(dialog.ban)}
          onLift={() => setDialog({ kind: 'lift', ban: dialog.ban })}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === 'lift' && <LiftBanDialog ban={dialog.ban} onClose={closeDialog} />}
      {dialog?.kind === 'archive' && <ArchiveBanDialog ban={dialog.ban} onClose={closeDialog} />}
    </AdminPage>
  )
}
