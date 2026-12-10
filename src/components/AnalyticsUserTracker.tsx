'use client'

import { useSession, useUser } from '@clerk/nextjs'
import { useEffect } from 'react'
import { z } from 'zod'
import storageKeys from '@/data/storageKeys'
import { useAnalyticsConsent } from '@/hooks/useAnalyticsConsent'
import { setAnalyticsUserProperties, type SignInMethod, trackEvent } from '@/lib/analytics'
import { ms } from '@/utils/time'
import { Role } from '@orm'

type ClerkUser = NonNullable<ReturnType<typeof useUser>['user']>

const RECENT_MS = ms.minutes(10)
const roleSchema = z.nativeEnum(Role)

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
  const parsedRole = roleSchema.safeParse(user?.publicMetadata?.role)
  const userRole = user
    ? parsedRole.success
      ? parsedRole.data.toLowerCase()
      : 'user'
    : 'anonymous'
  const signedIn = Boolean(user)

  useEffect(() => {
    if (!analyticsConsent || !userState.isLoaded) return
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
