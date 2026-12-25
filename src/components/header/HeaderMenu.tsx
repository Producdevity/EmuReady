'use client'

import { SignOutButton, SignUpButton, useUser } from '@clerk/nextjs'
import { Menu, Plus } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Button, ColorSelect, Dialog, DialogTrigger, FullScreenDialog, List } from '@/components/ui'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import { MenuLink } from './MenuLink'
import { MenuMyDevice } from './MenuMyDevice'
import { type NavigationItem, navigationItems } from './navigation'
import { useMyRole } from './useMyRole'

const accountItems: NavigationItem[] = [
  { href: '/feed', label: 'Activity' },
  { href: '/profile', label: 'Profile' },
]

export function HeaderMenu() {
  const [isOpen, setIsOpen] = useState(false)
  const { user, isLoaded } = useUser()
  const role = useMyRole()
  const items: NavigationItem[] = [
    ...navigationItems,
    { href: '/downloads', label: 'Download the app' },
    ...(user ? accountItems : []),
    ...(roleIncludesRole(role, Role.DEVELOPER) ? [{ href: '/admin', label: 'Admin' }] : []),
  ]

  function close() {
    setIsOpen(false)
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="icon" aria-label="Open menu" className="desk:hidden">
          <Menu aria-hidden />
        </Button>
      </DialogTrigger>
      <FullScreenDialog title="Menu">
        <nav aria-label="Main" className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
          <MenuMyDevice />
          <List>
            {items.map((item) => (
              <MenuLink key={item.href} item={item} onOpen={close} />
            ))}
          </List>
          {user && (
            <Button asChild size="lg">
              <Link href="/listings/new" onClick={close}>
                <Plus aria-hidden />
                Add report
              </Link>
            </Button>
          )}
          {isLoaded && !user && (
            <SignUpButton>
              <Button size="lg">Sign up</Button>
            </SignUpButton>
          )}
          <div className="mt-auto flex flex-wrap items-end justify-between gap-4 pt-4">
            <ColorSelect />
            {user && (
              <SignOutButton>
                <Button variant="secondary">Sign out</Button>
              </SignOutButton>
            )}
          </div>
        </nav>
      </FullScreenDialog>
    </Dialog>
  )
}
