'use client'

import { type ReactNode } from 'react'
import useMounted from '@/hooks/useMounted'

interface Props {
  skeleton: ReactNode
  children: ReactNode
}

/**
 * A page with the rows from the server. The server does not know what `SavedListCheck` finds, so
 * someone with a saved device sees the skeleton until the list for that device can load.
 */
export function FirstView(props: Props) {
  const isMounted = useMounted()

  return (
    <>
      <div className={isMounted ? 'contents' : 'contents in-data-saved-list:hidden'}>
        {props.children}
      </div>
      {!isMounted && <div className="hidden in-data-saved-list:contents">{props.skeleton}</div>}
    </>
  )
}
