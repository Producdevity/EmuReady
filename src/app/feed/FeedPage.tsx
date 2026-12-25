'use client'

import { useUser } from '@clerk/nextjs'
import Link from 'next/link'
import { SignedOutPage } from '@/components/auth/SignedOutPage'
import { Button } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { FeedContent } from './components/FeedContent'
import { FeedLoading } from './components/FeedLoading'

export default function FeedPage() {
  const { isLoaded, isSignedIn } = useUser()

  if (!isLoaded) return <FeedLoading />
  if (!isSignedIn) {
    return (
      <SignedOutPage title="Activity" detail="Sign in to see the reports of users you follow">
        <Button asChild variant="secondary">
          <Link href={REPORT_KINDS.handheld.path}>View all reports</Link>
        </Button>
      </SignedOutPage>
    )
  }

  return <FeedContent />
}
