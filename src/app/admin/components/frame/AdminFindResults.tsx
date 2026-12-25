import Link from 'next/link'
import { type AdminMenuItem, type AdminViewer } from '@/app/admin/config/menu'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { Avatar } from '@/components/ui'
import { UI_CONSTANTS } from '@/data/constants'
import useDebouncedValue from '@/hooks/useDebouncedValue'
import { api } from '@/lib/api'
import { formatUserRole } from '@/utils/format'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { AdminMenuLink } from './AdminMenuLink'

const MIN_USER_SEARCH_LENGTH = 2
const USER_LIMIT = 8

interface Props {
  search: string
  items: readonly AdminMenuItem[]
  viewer: AdminViewer
  onNavigate: () => void
}

export function AdminFindResults(props: Props) {
  const term = props.search.trim()
  const debouncedTerm = useDebouncedValue(term, UI_CONSTANTS.DEBOUNCE_DELAY)
  const pages = props.items.filter((item) => item.label.toLowerCase().includes(term.toLowerCase()))
  const canFindUsers = hasPermission(props.viewer.permissions, PERMISSIONS.VIEW_USER_BANS)
  const usersQuery = api.users.searchUsers.useQuery(
    { query: debouncedTerm, limit: USER_LIMIT },
    { enabled: canFindUsers && debouncedTerm.length >= MIN_USER_SEARCH_LENGTH },
  )
  const users = term.length >= MIN_USER_SEARCH_LENGTH ? (usersQuery.data ?? []) : []
  const isSearching = canFindUsers && (usersQuery.isFetching || debouncedTerm !== term)

  return (
    <>
      <ul>
        {pages.map((item) => (
          <li key={item.href}>
            <AdminMenuLink
              href={item.href}
              label={item.label}
              icon={item.icon}
              isActive={false}
              onNavigate={props.onNavigate}
            />
          </li>
        ))}
      </ul>
      {users.length > 0 && (
        <section aria-labelledby="admin-find-users">
          <h2 id="admin-find-users" className="px-3 pt-3 pb-1 text-sm font-medium text-soft">
            Users
          </h2>
          <ul>
            {users.map((user) => (
              <li key={user.id}>
                <Link
                  href={`${ADMIN_ROUTES.USERS}/${user.id}`}
                  onClick={props.onNavigate}
                  className="flex min-h-13 items-center gap-3 rounded-xl px-3 hover:bg-accent/5"
                >
                  <Avatar size="sm" name={user.name ?? user.email} src={user.profileImage} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{user.name ?? user.email}</span>
                    <span className="block truncate text-sm text-soft">
                      {formatUserRole(user.role)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p aria-live="polite" className="px-3 py-2 text-sm text-soft">
        {isSearching
          ? 'Searching users'
          : pages.length + users.length === 0
            ? `Nothing found for "${term}"`
            : `${pages.length + users.length} found`}
      </p>
    </>
  )
}
