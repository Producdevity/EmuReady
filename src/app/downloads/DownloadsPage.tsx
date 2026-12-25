'use client'

import { useUser } from '@clerk/nextjs'
import { SignedOutPage } from '@/components/auth/SignedOutPage'
import { ListSkeleton } from '@/components/ui'
import { BetaAccess } from './components/BetaAccess'
import { BetaDownload } from './components/BetaDownload'
import { LiteDownload } from './components/LiteDownload'

export function DownloadsPage() {
  const { isLoaded, isSignedIn } = useUser()

  if (isLoaded && !isSignedIn) {
    return <SignedOutPage title="EmuReady for Android" detail="Sign in to download the app" />
  }

  return (
    <div className="page-width pt-6 pb-8 desk:pt-10">
      <h1 className="text-title">EmuReady for Android</h1>
      <div className="mt-6 grid items-start gap-x-8 gap-y-8 desk:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-8">
          <LiteDownload />
          {isLoaded ? <BetaDownload /> : <ListSkeleton rows={2} />}
        </div>
        {isLoaded ? <BetaAccess /> : <ListSkeleton rows={3} />}
      </div>
    </div>
  )
}
