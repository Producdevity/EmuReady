import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { redirect, useSearchParams } from 'next/navigation'
import { findProfilePart } from '@/app/profile/profile-parts'
import { Button, ListSkeleton, LoadError } from '@/components/ui'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import { ProfileMenu } from './ProfileMenu'
import { ProfilePart } from './ProfilePart'

export function OwnProfile() {
  const tab = useSearchParams().get('tab')
  const part = findProfilePart(tab)
  const profileQuery = api.users.getProfile.useQuery()

  // The old profile had a tab with links to the admin area.
  if (tab === 'admin' && roleIncludesRole(profileQuery.data?.role, Role.MODERATOR)) {
    redirect('/admin')
  }

  return (
    <div className="page-width pt-5 pb-16 desk:pt-7">
      {part && (
        <Button
          asChild
          variant="secondary"
          size="sm"
          icon={ChevronLeft}
          className="mb-5 desk:hidden"
        >
          <Link href="/profile">Profile</Link>
        </Button>
      )}
      <h1 className="text-title">
        <span className="max-desk:hidden">Profile</span>
        <span className="desk:hidden">{part?.label ?? 'Profile'}</span>
      </h1>

      <div className="mt-4 items-start desk:mt-6 desk:grid desk:grid-cols-[20rem_minmax(0,1fr)] desk:gap-8">
        {/* A phone shows the menu or a part, a wide screen both. */}
        <ProfileMenu
          selected={part?.id ?? 'profile'}
          profile={profileQuery.data}
          className={cn(part && 'max-desk:hidden')}
        />
        <div className={cn(!part && 'max-desk:hidden')}>
          {profileQuery.data ? (
            <ProfilePart id={part?.id ?? 'profile'} profile={profileQuery.data} />
          ) : profileQuery.isError ? (
            <LoadError
              title="Your profile could not be loaded"
              error={profileQuery.error}
              onRetry={() => profileQuery.refetch()}
              isRetrying={profileQuery.isRefetching}
            />
          ) : (
            <ListSkeleton rows={8} />
          )}
        </div>
      </div>
    </div>
  )
}
