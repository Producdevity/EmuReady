'use client'

import { SignUpButton, useUser } from '@clerk/nextjs'
import { ChevronRight, Menu } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import {
  Button,
  Dialog,
  DialogTrigger,
  FullScreenDialog,
  List,
  ListRow,
  ColorSelect,
} from '@/components/ui'
import { trackEvent } from '@/lib/analytics'
import { MenuMyDevice } from './MenuMyDevice'
import { isCurrentPage, navigationItems } from './navigation'

export function HeaderMenu() {
  const [isOpen, setIsOpen] = useState(false)
  const pathname = usePathname()
  const { user, isLoaded } = useUser()

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="icon" aria-label="Open menu" className="desk:hidden">
          <Menu aria-hidden />
        </Button>
      </DialogTrigger>
      <FullScreenDialog title="Menu">
        <nav aria-label="Main" className="flex flex-1 flex-col gap-6 overflow-y-auto p-4">
          <List>
            {navigationItems.map((item) => (
              <ListRow
                key={item.href}
                title={item.label}
                href={item.href}
                isSelected={isCurrentPage(item.href, pathname)}
                trailing={<ChevronRight aria-hidden className="size-5 text-soft" />}
                onClick={() => {
                  trackEvent('navigation_click', {
                    menu_item: item.label,
                    nav_location: 'main_nav',
                  })
                  setIsOpen(false)
                }}
              />
            ))}
          </List>
          <MenuMyDevice />
          {user && (
            <Button asChild size="lg">
              <Link href="/listings/new" onClick={() => setIsOpen(false)}>
                Create Compatibility Report
              </Link>
            </Button>
          )}
          {isLoaded && !user && (
            <SignUpButton>
              <Button size="lg">Sign up</Button>
            </SignUpButton>
          )}
          <ColorSelect className="mt-auto self-center" />
        </nav>
      </FullScreenDialog>
    </Dialog>
  )
}
