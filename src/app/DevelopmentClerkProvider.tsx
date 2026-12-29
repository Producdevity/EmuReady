import { ClerkProvider } from '@clerk/nextjs'
import { connection } from 'next/server'
import { type PropsWithChildren } from 'react'
import { clerkAppearance } from '@/lib/clerk-appearance'
import { clerkLocalization } from '@/lib/clerk-localization'

export async function DevelopmentClerkProvider(props: PropsWithChildren) {
  await connection()

  return (
    <ClerkProvider appearance={clerkAppearance} localization={clerkLocalization}>
      {props.children}
    </ClerkProvider>
  )
}
