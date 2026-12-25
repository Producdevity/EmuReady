import { ClerkProvider } from '@clerk/nextjs'
import { type PropsWithChildren, Suspense } from 'react'
import { clerkAppearance } from '@/lib/clerk-appearance'
import { clerkLocalization } from '@/lib/clerk-localization'
import { DevelopmentClerkProvider } from './DevelopmentClerkProvider'

export function ClerkBoundary(props: PropsWithChildren) {
  if (process.env.NODE_ENV !== 'development') {
    return (
      <Suspense fallback={null}>
        <ClerkProvider appearance={clerkAppearance} localization={clerkLocalization}>
          {props.children}
        </ClerkProvider>
      </Suspense>
    )
  }

  return (
    <Suspense fallback={null}>
      <DevelopmentClerkProvider>{props.children}</DevelopmentClerkProvider>
    </Suspense>
  )
}
