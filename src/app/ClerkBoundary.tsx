import { ClerkProvider } from '@clerk/nextjs'
import { shadesOfPurple } from '@clerk/ui/themes'
import { type PropsWithChildren, Suspense } from 'react'
import { DevelopmentClerkProvider } from './DevelopmentClerkProvider'

export function ClerkBoundary(props: PropsWithChildren) {
  if (process.env.NODE_ENV !== 'development') {
    return (
      <Suspense fallback={null}>
        <ClerkProvider appearance={{ theme: shadesOfPurple }}>{props.children}</ClerkProvider>
      </Suspense>
    )
  }

  return (
    <Suspense fallback={null}>
      <DevelopmentClerkProvider>{props.children}</DevelopmentClerkProvider>
    </Suspense>
  )
}
