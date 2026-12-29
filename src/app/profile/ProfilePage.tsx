'use client'

import { useUser } from '@clerk/nextjs'
import { SignedOutPage } from '@/components/auth/SignedOutPage'
import { PageSkeletonLoading } from '@/components/ui'
import { OwnProfile } from './components/OwnProfile'

export function ProfilePage() {
  const { user, isLoaded } = useUser()

  if (!isLoaded) return <PageSkeletonLoading />
  if (!user) return <SignedOutPage title="Profile" detail="Sign in to see your profile" />
  return <OwnProfile />
}
