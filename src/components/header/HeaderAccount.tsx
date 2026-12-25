'use client'

import { SignInButton, SignUpButton, UserButton, useUser } from '@clerk/nextjs'
import { LayoutDashboard, Newspaper, PenLine, UserRound } from 'lucide-react'
import NotificationCenter from '@/components/notifications/NotificationCenter'
import { Button, Skeleton } from '@/components/ui'
import useMounted from '@/hooks/useMounted'
import { api } from '@/lib/api'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'

export function HeaderAccount() {
  const { user, isLoaded } = useUser()
  const mounted = useMounted()
  const userQuery = api.users.me.useQuery(undefined, { enabled: Boolean(user) })
  const role = user ? userQuery.data?.role : null

  if (!mounted || !isLoaded) return <Skeleton className="size-9.5 rounded-full" />

  if (!user) {
    return (
      <>
        <SignInButton>
          <Button variant="secondary">Sign in</Button>
        </SignInButton>
        <SignUpButton>
          <Button className="max-desk:hidden">Sign up</Button>
        </SignUpButton>
      </>
    )
  }

  return (
    <>
      <NotificationCenter />
      <UserButton appearance={{ elements: { avatarBox: 'size-9.5' } }}>
        <UserButton.MenuItems>
          <UserButton.Link
            href="/profile"
            label="Profile"
            labelIcon={<UserRound className="size-4" />}
          />
          <UserButton.Link href="/feed" label="Feed" labelIcon={<Newspaper className="size-4" />} />
          {roleIncludesRole(role, Role.AUTHOR) && (
            <UserButton.Link
              href="/listings/new"
              label="Create Compatibility Report"
              labelIcon={<PenLine className="size-4" />}
            />
          )}
          {roleIncludesRole(role, Role.DEVELOPER) && (
            <UserButton.Link
              href="/admin"
              label="Admin"
              labelIcon={<LayoutDashboard className="size-4" />}
            />
          )}
        </UserButton.MenuItems>
      </UserButton>
    </>
  )
}
