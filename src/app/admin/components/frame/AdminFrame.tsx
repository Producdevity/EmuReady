'use client'

import { ChevronDown, Menu } from 'lucide-react'
import { redirect, usePathname } from 'next/navigation'
import { type PropsWithChildren, useState } from 'react'
import {
  type AdminViewer,
  canOpenAdminPage,
  getActiveMenuItem,
  getAdminMenu,
  getAdminPage,
} from '@/app/admin/config/menu'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { NoAccess } from '@/components/admin'
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui'
import { api } from '@/lib/api'
import { Role } from '@orm'
import { AdminMenu } from './AdminMenu'
import { useAdminMenuCounts } from './useAdminMenuCounts'

interface Props extends PropsWithChildren {
  viewer: AdminViewer
}

export function AdminFrame(props: Props) {
  const { viewer } = props
  const pathname = usePathname()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const counts = useAdminMenuCounts(viewer)
  const emulatorsQuery = api.verifiedDevelopers.getMyVerifiedEmulators.useQuery(undefined, {
    enabled: viewer.role === Role.DEVELOPER,
  })
  const groups = getAdminMenu(
    viewer,
    (emulatorsQuery.data ?? []).map((emulator) => emulator.id),
  )
  const page = getAdminPage(pathname)
  const hasAccess = !page || canOpenAdminPage(page, viewer)
  const instead = page?.insteadHref && getAdminPage(page.insteadHref)
  if (!hasAccess && instead && canOpenAdminPage(instead, viewer)) redirect(instead.href)

  const pageName =
    pathname === ADMIN_ROUTES.DASHBOARD
      ? 'Overview'
      : ((getActiveMenuItem(pathname, groups) ?? page)?.label ?? 'Overview')

  return (
    <div className="page-width items-start gap-10 pt-4.5 pb-16 desk:grid desk:grid-cols-[15.5rem_minmax(0,1fr)] desk:pt-7">
      <nav
        aria-label="Admin"
        data-testid="admin-nav"
        className="sticky top-[calc(var(--header-height)+0.5rem)] -m-1 max-h-[calc(100dvh-var(--header-height)-1rem)] scrollbar-hide overflow-y-auto p-1 max-desk:hidden"
      >
        <AdminMenu viewer={viewer} groups={groups} counts={counts} />
      </nav>

      <Dialog open={isMenuOpen} onOpenChange={setIsMenuOpen}>
        <DialogTrigger asChild>
          <Button variant="secondary" isFullWidth className="mb-6 justify-start desk:hidden">
            <Menu aria-hidden />
            <span className="min-w-0 flex-1 truncate text-left">{`Admin: ${pageName}`}</span>
            <ChevronDown aria-hidden />
          </Button>
        </DialogTrigger>
        <DialogContent
          className="content-start"
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>Admin</DialogTitle>
          </DialogHeader>
          <nav aria-label="Admin pages" className="-mx-2">
            <AdminMenu
              viewer={viewer}
              groups={groups}
              counts={counts}
              areAllOpen
              onNavigate={() => setIsMenuOpen(false)}
            />
          </nav>
        </DialogContent>
      </Dialog>

      <div className="min-w-0">{hasAccess ? props.children : <NoAccess />}</div>
    </div>
  )
}
