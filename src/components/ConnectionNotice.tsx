'use client'

import { onlineManager } from '@tanstack/react-query'
import { useEffect } from 'react'
import toast from '@/lib/toast'

const TOAST_ID = 'connection'

/** Requests wait while the browser is offline, so every page needs to say what it waits for. */
export function ConnectionNotice() {
  useEffect(
    () =>
      onlineManager.subscribe((isOnline) => {
        if (isOnline) return toast.dismiss(TOAST_ID)
        toast.warning('No internet connection', {
          id: TOAST_ID,
          description: 'The page goes on loading when the connection is back.',
          duration: Infinity,
        })
      }),
    [],
  )

  return null
}
