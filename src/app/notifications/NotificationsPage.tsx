'use client'

import { useUser } from '@clerk/nextjs'
import { SignedOutPage } from '@/components/auth/SignedOutPage'
import { NotificationInbox } from './components/NotificationInbox'
import { NotificationsLoading } from './components/NotificationsLoading'

export default function NotificationsPage() {
  const { isLoaded, isSignedIn } = useUser()

  if (!isLoaded) return <NotificationsLoading />
  if (!isSignedIn) {
    return <SignedOutPage title="Notifications" detail="Sign in to see your notifications" />
  }

  return <NotificationInbox />
}
