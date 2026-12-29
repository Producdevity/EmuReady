'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import useMounted from '@/hooks/useMounted'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import getErrorMessage from '@/utils/getErrorMessage'
import { ms } from '@/utils/time'
import { PatreonResult } from './PatreonResult'

interface Props {
  code: string | null
  state: string | null
}

interface Failure {
  message?: string
}

function getUsedCodeKey(code: string) {
  return `patreon_oauth_code:${code}`
}

function wasCodeUsedInTab(code: string | null) {
  if (!code || typeof window === 'undefined') return false
  try {
    return Boolean(window.sessionStorage.getItem(getUsedCodeKey(code)))
  } catch {
    return false
  }
}

export function PatreonAttempt(props: Props) {
  const router = useRouter()
  const isMounted = useMounted()
  const [wasCodeUsed] = useState(() => wasCodeUsedInTab(props.code))
  const [isConnected, setIsConnected] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const { mutateAsync: connect } = api.entitlements.linkPatreonCallback.useMutation()
  const startedRef = useRef(false)

  useEffect(() => {
    if (startedRef.current || !props.code || !props.state || wasCodeUsed) return
    // OAuth authorization codes can be redeemed only once.
    startedRef.current = true
    try {
      window.sessionStorage.setItem(getUsedCodeKey(props.code), '1')
    } catch {
      // Browser storage can be unavailable; the in-memory guard still applies.
    }

    connect({ code: props.code, state: props.state })
      .then((result) => {
        if (result.ok) setIsConnected(true)
        else setFailure({ message: result.message })
      })
      .catch((error: unknown) => {
        logger.error('[PatreonAttempt] Connecting Patreon failed', error)
        setFailure({ message: getErrorMessage(error, 'Start again from the downloads page.') })
      })
  }, [props.code, props.state, wasCodeUsed, connect])

  useEffect(() => {
    if (!isConnected) return
    const timer = setTimeout(() => router.replace('/downloads'), ms.seconds(2))
    return () => clearTimeout(timer)
  }, [router, isConnected])

  if (isMounted && (!props.code || !props.state)) {
    return <PatreonResult status="error" detail="Missing code or state" />
  }
  if (isMounted && wasCodeUsed) {
    return (
      <PatreonResult
        status="error"
        detail="This authorization code was already used. Start again from the downloads page."
      />
    )
  }
  if (failure) return <PatreonResult status="error" detail={failure.message} />
  if (isConnected)
    return <PatreonResult status="success" detail="You can download beta versions." />
  return <PatreonResult status="pending" />
}
