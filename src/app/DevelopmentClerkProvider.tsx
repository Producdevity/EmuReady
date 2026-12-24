import { ClerkProvider } from '@clerk/nextjs'
import { connection } from 'next/server'
import { type PropsWithChildren } from 'react'
import { clerkAppearance } from '@/lib/clerk-appearance'

export async function DevelopmentClerkProvider(props: PropsWithChildren) {
  await connection()

  return <ClerkProvider appearance={clerkAppearance}>{props.children}</ClerkProvider>
}
