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
    <div className="group/admin page-width gap-7 xl:gap-10 pt-4.5 max-desk:flex max-desk:min-h-[calc(100dvh-var(--header-height))] max-desk:flex-col max-desk:gap-0 desk:grid desk:grid-cols-[15.5rem_minmax(0,1fr)] desk:items-start desk:pt-7 desk:pb-16">
      <nav
        aria-label="Admin"
        data-testid="admin-nav"
        className="sticky top-[calc(var(--header-height)+0.5rem)] -m-1 max-h-[calc(100dvh-var(--header-height)-1rem)] scrollbar-hide overflow-y-auto p-1 max-desk:hidden"
      >
        <AdminMenu viewer={viewer} groups={groups} counts={counts} />
      </nav>

      <div className="min-w-0">{hasAccess ? props.children : <NoAccess />}</div>

      <div className="pointer-events-none sticky bottom-0 z-20 -mx-(--page-side) mt-auto bg-linear-to-t from-ground from-66% to-transparent px-(--page-side) pt-6 pb-4 group-has-data-bottom-bar/admin:hidden desk:hidden">
        <Dialog open={isMenuOpen} onOpenChange={setIsMenuOpen}>
          <DialogTrigger asChild>
            <Button
              variant="secondary"
              isFullWidth
              aria-label={`Admin menu: ${pageName}`}
              className="pointer-events-auto bg-key-solid shadow-key-hover"
            >
              <Menu aria-hidden />
              <span className="truncate">{pageName}</span>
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
      </div>
    </div>
  )
}
