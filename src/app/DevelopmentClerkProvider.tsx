import { ClerkProvider } from '@clerk/nextjs'
import { shadesOfPurple } from '@clerk/ui/themes'
import { connection } from 'next/server'
import { type PropsWithChildren } from 'react'

export async function DevelopmentClerkProvider(props: PropsWithChildren) {
  await connection()

  return <ClerkProvider appearance={{ theme: shadesOfPurple }}>{props.children}</ClerkProvider>
}
