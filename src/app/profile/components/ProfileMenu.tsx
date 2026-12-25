import { SignOutButton } from '@clerk/nextjs'
import { ChevronRight, LayoutDashboard } from 'lucide-react'
import { PROFILE_PARTS, type ProfilePartId } from '@/app/profile/profile-parts'
import { WIDE_QUERY } from '@/components/catalog/CatalogLayout'
import { Button, List, ListRow } from '@/components/ui'
import { useMediaQuery } from '@/hooks'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'

interface Props {
  /** Marked on wide screens, where the part is next to the menu. */
  selected: ProfilePartId
  profile: RouterOutput['users']['getProfile'] | undefined
  className?: string
}

export function ProfileMenu(props: Props) {
  const { profile } = props
  const isWide = useMediaQuery(WIDE_QUERY)
  const reports = api.reportHistory.counts.useQuery().data
  const saved = api.bookmarks.getCounts.useQuery(
    { userId: profile?.id ?? '' },
    { enabled: Boolean(profile) },
  ).data
  const presets = api.pcListings.presets.get.useQuery({}).data
  const counts: Partial<Record<ProfilePartId, number>> = {
    reports: reports && reports.handheld + reports.pc,
    bookmarks:
      saved?.visibility === 'visible'
        ? saved.counts.listingBookmarks + saved.counts.pcListingBookmarks
        : undefined,
    'pc-presets': presets?.length,
  }

  function trackChoice(id: string) {
    trackEvent('navigation_click', { menu_item: id, nav_location: 'profile_tabs' })
  }

  return (
    <nav aria-label="Profile" className={props.className}>
      <List className="[&_a]:min-h-14">
        {PROFILE_PARTS.map((part) => (
          <ListRow
            key={part.id}
            href={`/profile?tab=${part.id}`}
            onClick={() => trackChoice(part.id)}
            isSelected={isWide && part.id === props.selected}
            leading={<part.icon aria-hidden className="size-5 shrink-0" />}
            title={part.label}
            trailing={
              <>
                <span className="text-soft tabular-nums">
                  {counts[part.id]?.toLocaleString('en')}
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 desk:hidden" />
              </>
            }
          />
        ))}
        {roleIncludesRole(profile?.role, Role.MODERATOR) && (
          <ListRow
            href="/admin"
            onClick={() => trackChoice('admin')}
            leading={<LayoutDashboard aria-hidden className="size-5 shrink-0" />}
            title="Admin"
            trailing={<ChevronRight aria-hidden className="size-5 shrink-0 desk:hidden" />}
          />
        )}
      </List>
      <SignOutButton>
        <Button variant="secondary" size="sm" className="mt-4">
          Sign out
        </Button>
      </SignOutButton>
    </nav>
  )
}
