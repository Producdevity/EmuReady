'use client'

import { useSession, useUser } from '@clerk/nextjs'
import { useEffect } from 'react'
import storageKeys from '@/data/storageKeys'
import { useAnalyticsConsent } from '@/hooks/useAnalyticsConsent'
import { setAnalyticsUserProperties, type SignInMethod, trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import { ms } from '@/utils/time'

type ClerkUser = NonNullable<ReturnType<typeof useUser>['user']>

const RECENT_MS = ms.minutes(10)

function getSignInMethod(user: ClerkUser): SignInMethod {
  switch (user.externalAccounts[0]?.provider) {
    case 'google':
      return 'google'
    case 'discord':
      return 'discord'
    case 'github':
      return 'github'
  }
  return user.primaryEmailAddress ? 'email' : 'other'
}

function readTrackedSessionId(): string | null {
  try {
    return localStorage.getItem(storageKeys.analytics.trackedSessionId)
  } catch {
    return null
  }
}

function writeTrackedSessionId(sessionId: string): void {
  try {
    localStorage.setItem(storageKeys.analytics.trackedSessionId, sessionId)
  } catch {
    // Storage can be unavailable (private mode); the event may then repeat on reload.
  }
}

/**
 * Sets the `signed_in` and `user_role` user properties and sends `login` or `sign_up` once per
 * Clerk session. A session created in the last 10 minutes counts as a fresh sign-in; an account
 * created in that window counts as a sign-up. Does nothing, and stores nothing, without analytics
 * consent.
 */
function AnalyticsUserTracker() {
  const userState = useUser()
  const sessionState = useSession()
  const analyticsConsent = useAnalyticsConsent()
  const user = userState.user
  const signedIn = Boolean(user)
  const userQuery = api.users.me.useQuery(undefined, { enabled: signedIn })
  const userRole = signedIn ? userQuery.data?.role.toLowerCase() : 'anonymous'

  useEffect(() => {
    if (!analyticsConsent || !userState.isLoaded || !userRole) return
    setAnalyticsUserProperties({ signed_in: signedIn, user_role: userRole })
  }, [analyticsConsent, userState.isLoaded, signedIn, userRole])

  const sessionId = sessionState.session?.id
  const sessionCreatedAt = sessionState.session?.createdAt.getTime()
  const accountCreatedAt = user?.createdAt?.getTime()
  const method = user ? getSignInMethod(user) : null

  useEffect(() => {
    if (!analyticsConsent || !sessionId || sessionCreatedAt === undefined || !method) return
    const now = Date.now()
    if (now - sessionCreatedAt > RECENT_MS) return
    if (readTrackedSessionId() === sessionId) return
    writeTrackedSessionId(sessionId)
    const isNewAccount = accountCreatedAt !== undefined && now - accountCreatedAt < RECENT_MS
    trackEvent(isNewAccount ? 'sign_up' : 'login', { method })
  }, [analyticsConsent, sessionId, sessionCreatedAt, accountCreatedAt, method])

  return null
}

export default AnalyticsUserTracker
