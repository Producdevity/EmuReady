import { LayoutGrid, Search } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import {
  type AdminCountKey,
  type AdminMenuGroup,
  type AdminViewer,
  getActiveMenuItem,
} from '@/app/admin/config/menu'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { Input } from '@/components/ui'
import { AdminFindResults } from './AdminFindResults'
import { AdminMenuLink } from './AdminMenuLink'
import { AdminMenuSection } from './AdminMenuSection'

const OPEN_ON_OVERVIEW = 3

interface Props {
  viewer: AdminViewer
  groups: readonly AdminMenuGroup[]
  counts: Partial<Record<AdminCountKey, number>>
  /** On a phone the whole menu is open. */
  areAllOpen?: boolean
  onNavigate?: () => void
}

export function AdminMenu(props: Props) {
  const pathname = usePathname()
  const [search, setSearch] = useState('')
  const [toggled, setToggled] = useState<Partial<Record<string, boolean>>>({})
  const isOverview = pathname === ADMIN_ROUTES.DASHBOARD
  const activeItem = getActiveMenuItem(pathname, props.groups)

  function isOpen(group: AdminMenuGroup, index: number) {
    return (
      toggled[group.label] ??
      (props.areAllOpen ||
        index === 0 ||
        (isOverview && index < OPEN_ON_OVERVIEW) ||
        group.items.some((item) => item === activeItem))
    )
  }

  function handleNavigate() {
    setSearch('')
    props.onNavigate?.()
  }

  return (
    <>
      <Input
        type="search"
        aria-label="Find a page or a user"
        placeholder="Find a page or a user"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        leftIcon={<Search className="size-5" />}
        className="mb-3"
      />
      {search.trim() ? (
        <AdminFindResults
          search={search}
          items={props.groups.flatMap((group) => group.items)}
          viewer={props.viewer}
          onNavigate={handleNavigate}
        />
      ) : (
        <>
          <AdminMenuLink
            href={ADMIN_ROUTES.DASHBOARD}
            label="Overview"
            icon={LayoutGrid}
            isActive={isOverview}
            onNavigate={handleNavigate}
          />
          {props.groups.map((group, index) => (
            <AdminMenuSection
              key={group.label}
              group={group}
              isOpen={isOpen(group, index)}
              onToggle={() =>
                setToggled((current) => ({ ...current, [group.label]: !isOpen(group, index) }))
              }
              activeItem={activeItem}
              counts={props.counts}
              onNavigate={handleNavigate}
            />
          ))}
        </>
      )}
    </>
  )
}
