'use client'

import { Search } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/ui'
import { GameSearchField } from '@/features/games/search/client/GameSearchField'
import { cn } from '@/lib/utils'
import { SearchDialog } from './SearchDialog'

export function HeaderSearch() {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  // The home page has its own search field in the hero.
  const hasField = usePathname() !== '/'

  return (
    <>
      {hasField && (
        <GameSearchField
          location="navbar"
          results="floating"
          className="ml-auto w-full max-w-115 max-xl:hidden"
        />
      )}
      <Button
        variant="secondary"
        size="icon"
        aria-label="Search games"
        onClick={() => setIsDialogOpen(true)}
        className={cn('lg:ml-auto', hasField && 'xl:hidden')}
      >
        <Search aria-hidden />
      </Button>
      <SearchDialog isOpen={isDialogOpen} onClose={() => setIsDialogOpen(false)} />
    </>
  )
}
