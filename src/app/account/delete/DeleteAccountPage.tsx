'use client'

import { SignInButton, useClerk, useUser } from '@clerk/nextjs'
import Link from 'next/link'
import { Button, Card, PageSkeletonLoading } from '@/components/ui'

const linkClassName = 'text-accent underline-offset-4 hover:underline'

export function DeleteAccountPage() {
  const { isLoaded, isSignedIn } = useUser()
  const { openUserProfile } = useClerk()

  if (!isLoaded) return <PageSkeletonLoading />

  return (
    <div className="page-width pt-5 pb-16 desk:pt-7">
      <h1 className="text-title">Delete account</h1>
      <Card className="mt-6 max-w-170">
        <h2 className="text-section">Your reports</h2>
        <p className="mt-2">Your Handheld Reports and PC Reports stay public without your name.</p>
        <h2 className="mt-6 text-section">Deleted right away</h2>
        <ul className="mt-3 list-disc space-y-2.5 pl-5 marker:text-soft">
          <li>Profile, picture and settings</li>
          <li>Comments and votes</li>
          <li>Saved reports, followed games and users</li>
          <li>Devices and PC presets</li>
        </ul>

        {isSignedIn ? (
          <>
            <p className="mt-6">
              You cannot undo this.{' '}
              <Link href="/account/data" className={linkClassName}>
                Download your data
              </Link>{' '}
              first if you want to keep it.
            </p>
            <p className="mt-3">
              Your account window opens next. Choose Security, then Delete account.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild variant="secondary">
                <Link href="/profile?tab=account">Keep account</Link>
              </Button>
              <Button variant="danger" onClick={() => openUserProfile()}>
                Delete account
              </Button>
            </div>
          </>
        ) : (
          <>
            <h2 className="mt-6 text-section">How to delete your account</h2>
            <ol className="mt-3 list-decimal space-y-2.5 pl-5">
              <li>Sign in to EmuReady.</li>
              <li>Open Profile, Account.</li>
              <li>Choose Delete account.</li>
            </ol>
            <p className="mt-6">
              No access to your account? Write to the address in the{' '}
              <Link href="/privacy" className={linkClassName}>
                Privacy Policy
              </Link>
              .
            </p>
            <SignInButton mode="modal">
              <Button className="mt-6">Sign in</Button>
            </SignInButton>
          </>
        )}
      </Card>
    </div>
  )
}
