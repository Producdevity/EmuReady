'use client'

import { Search } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Button, KeyHint } from '@/components/ui'
import { SiteSearchField } from '@/features/games/search/client/SiteSearchField'
import { cn } from '@/lib/utils'
import { SearchDialog } from './SearchDialog'

/** Ctrl K or ⌘ K opens the search, Escape gives the focus back. */
export function HeaderSearch() {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const fieldRef = useRef<HTMLInputElement>(null)
  const returnRef = useRef<HTMLElement | null>(null)
  // The home page has its own search field in the hero.
  const hasField = usePathname() !== '/'

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey)) return
      event.preventDefault()
      const field = fieldRef.current
      if (!field?.offsetParent) return setIsDialogOpen(true)
      if (document.activeElement === field) return
      returnRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null
      field.focus()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  function returnFocus() {
    returnRef.current?.focus({ preventScroll: true })
    returnRef.current = null
  }

  return (
    <>
      {hasField && (
        <SiteSearchField
          ref={fieldRef}
          location="navbar"
          results="floating"
          rightIcon={
            <KeyHint name="Ctrl K" className="h-6 bg-pad px-2 shadow-pad max-[90rem]:hidden" />
          }
          onEscape={returnFocus}
          inputClassName="min-[90rem]:pr-21"
          className="ml-auto w-full max-w-115 max-xl:hidden"
        />
      )}
      <Button
        variant="secondary"
        size="icon"
        aria-label="Search"
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => setIsDialogOpen(true)}
        className={cn('desk:ml-auto', hasField && 'xl:hidden')}
      >
        <Search aria-hidden />
      </Button>
      <SearchDialog
        location="navbar"
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
      />
    </>
  )
}
