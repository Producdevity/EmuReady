'use client'

import { UserButton, useUser } from '@clerk/nextjs'
import { LayoutDashboard, Newspaper, PenLine, UserRound } from 'lucide-react'
import NotificationCenter from '@/components/notifications/NotificationCenter'
import { Skeleton } from '@/components/ui'
import { pressMotionClassName } from '@/components/ui/key-surface'
import { REPORT_KINDS } from '@/data/report-kinds'
import useMounted from '@/hooks/useMounted'
import { useThemeSwitch } from '@/hooks/useThemeSwitch'
import { cn } from '@/lib/utils'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import { useMyRole } from './useMyRole'
import { VisitorButtons } from './VisitorButtons'

export function HeaderAccount() {
  const { user, isLoaded } = useUser()
  const mounted = useMounted()
  const theme = useThemeSwitch()
  const role = useMyRole()

  if (!mounted || !isLoaded) {
    return (
      <>
        <div className="contents in-data-account:hidden">
          <VisitorButtons />
        </div>
        <div className="hidden in-data-account:contents">
          <Skeleton className="size-11.5 rounded-button" />
          <Skeleton className="size-11.5 rounded-button max-desk:hidden" />
        </div>
      </>
    )
  }

  if (!user) return <VisitorButtons />

  return (
    <>
      <NotificationCenter />
      <div
        className={cn(
          pressMotionClassName,
          'flex shrink-0 rounded-button shadow-button hover:shadow-button-hover active:shadow-none max-desk:hidden',
        )}
      >
        <UserButton appearance={{ elements: { avatarBox: 'size-11.5' } }}>
          <UserButton.MenuItems>
            <UserButton.Link
              href="/profile"
              label="Profile"
              labelIcon={<UserRound className="size-4" />}
            />
            <UserButton.Link
              href="/feed"
              label="Activity"
              labelIcon={<Newspaper className="size-4" />}
            />
            {roleIncludesRole(role, Role.AUTHOR) &&
              Object.values(REPORT_KINDS).map((kind) => (
                <UserButton.Link
                  key={kind.path}
                  href={`${kind.path}/new`}
                  label={`Add ${kind.label}`}
                  labelIcon={<PenLine className="size-4" />}
                />
              ))}
            {roleIncludesRole(role, Role.DEVELOPER) && (
              <UserButton.Link
                href="/admin"
                label="Admin"
                labelIcon={<LayoutDashboard className="size-4" />}
              />
            )}
            <UserButton.Action
              label={theme.label}
              labelIcon={<theme.icon className="size-4" />}
              onClick={theme.switchTheme}
            />
          </UserButton.MenuItems>
        </UserButton>
      </div>
    </>
  )
}
