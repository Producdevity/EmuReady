import { type Metadata } from 'next'
import { Suspense } from 'react'
import { PageSkeletonLoading } from '@/components/ui/PageSkeletonLoading'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { ProfilePage } from './ProfilePage'

export const metadata: Metadata = {
  ...generatePageMetadata(
    'Profile',
    'Your page, reports, saved reports, devices and settings on EmuReady.',
    '/profile',
  ),
  robots: { index: false },
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeletonLoading />}>
      <ProfilePage />
    </Suspense>
  )
}
