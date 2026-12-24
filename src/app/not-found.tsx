'use client'

import { SignInButton, SignUpButton } from '@clerk/nextjs'
import { ArrowLeft, House } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { Button } from '@/components/ui'
import { trackEvent } from '@/lib/analytics'

export default function NotFound() {
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    trackEvent('page_not_found', {})
    console.error('404 error: Page not found')
  }, [pathname])

  return (
    <div className="page-width grid justify-items-center gap-8 py-16 text-center">
      <h1 className="text-title">
        <span className="block text-hero text-accent">404</span> Page Not Found
      </h1>
      <p className="text-lg text-soft">How did you even end up here? Better get moving.</p>

      <div className="flex flex-wrap justify-center gap-3">
        <Button variant="secondary" size="lg" icon={ArrowLeft} onClick={() => router.back()}>
          Go Back
        </Button>
        <Button asChild size="lg" icon={House}>
          <Link href="/">Go Home</Link>
        </Button>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild variant="secondary">
          <Link href="/listings">Handheld Reports</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/games">Games</Link>
        </Button>
        <SignInButton mode="modal">
          <Button variant="secondary">Login</Button>
        </SignInButton>
        <SignUpButton mode="modal">
          <Button variant="secondary">Sign Up</Button>
        </SignUpButton>
      </div>
    </div>
  )
}
