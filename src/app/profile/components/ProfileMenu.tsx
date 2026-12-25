import { SignOutButton } from '@clerk/nextjs'
import { LayoutDashboard } from 'lucide-react'
import { PROFILE_GROUPS, type ProfilePartId } from '@/app/profile/profile-parts'
import { useProfileStates } from '@/app/profile/useProfileStates'
import { WIDE_QUERY } from '@/components/catalog/CatalogLayout'
import { Button, List } from '@/components/ui'
import { useMediaQuery } from '@/hooks'
import { type RouterOutput } from '@/types/trpc'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import { ProfileMenuRow } from './ProfileMenuRow'

interface Props {
  /** Marked on wide screens, where the part is next to the menu. */
  selected: ProfilePartId
  profile: RouterOutput['users']['getProfile'] | undefined
  className?: string
}

export function ProfileMenu(props: Props) {
  const isWide = useMediaQuery(WIDE_QUERY)
  const states = useProfileStates(props.profile)

  return (
    <nav aria-label="Profile" className={props.className}>
      {PROFILE_GROUPS.map((group) => (
        <section key={group.heading} aria-label={group.heading} className="mb-4">
          <h2 className="mb-1.5 px-1.5 text-sm font-medium text-soft">{group.heading}</h2>
          <List className="[&_a]:min-h-14">
            {group.parts.map((part) => (
              <ProfileMenuRow
                key={part.id}
                href={`/profile?tab=${part.id}`}
                menuItem={part.id}
                icon={part.icon}
                label={part.label}
                isSelected={isWide && part.id === props.selected}
                {...states[part.id]}
              />
            ))}
          </List>
        </section>
      ))}
      {roleIncludesRole(props.profile?.role, Role.MODERATOR) && (
        <List className="mb-4 [&_a]:min-h-14">
          <ProfileMenuRow href="/admin" menuItem="admin" icon={LayoutDashboard} label="Admin" />
        </List>
      )}
      <SignOutButton>
        <Button variant="secondary" size="sm">
          Sign out
        </Button>
      </SignOutButton>
    </nav>
  )
}
