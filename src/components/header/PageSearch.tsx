'use client'

import { Search } from 'lucide-react'
import { useState } from 'react'
import { FieldShell, getFieldControlClassName } from '@/components/ui/form/FieldShell'
import {
  SITE_SEARCH_LABEL,
  SITE_SEARCH_PLACEHOLDER,
  SiteSearchField,
} from '@/features/games/search/client/SiteSearchField'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'
import { SearchDialog } from './SearchDialog'

interface Props {
  location: 'home' | 'not_found'
  className?: string
  inputClassName?: string
}

/** The site search inside a page. Touch screens search in a dialog, which stays above the keyboard. */
export function PageSearch(props: Props) {
  const isTouch = useMediaQuery('(pointer: coarse)')
  const [isOpen, setIsOpen] = useState(false)

  if (!isTouch) {
    return (
      <SiteSearchField
        location={props.location}
        results="floating"
        className={props.className}
        inputClassName={props.inputClassName}
      />
    )
  }

  return (
    <>
      <FieldShell leftIcon={<Search className="size-5" />} className={props.className}>
        <button
          type="button"
          aria-label={SITE_SEARCH_LABEL}
          aria-haspopup="dialog"
          onClick={() => setIsOpen(true)}
          className={cn(
            getFieldControlClassName({ hasLeftIcon: true }),
            'truncate text-left text-soft',
            props.inputClassName,
          )}
        >
          {SITE_SEARCH_PLACEHOLDER}
        </button>
      </FieldShell>
      <SearchDialog location={props.location} isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  )
}
