'use client'

import { useAuth } from '@clerk/nextjs'
import { useState, type PropsWithChildren } from 'react'
import { SessionQueryProvider } from './SessionQueryProvider'
import { api } from './trpc-react'

export { api }

export function TRPCProvider(props: PropsWithChildren) {
  const auth = useAuth()
  const [session, setSession] = useState({ id: auth.sessionId, generation: 0 })
  if (session.id !== auth.sessionId) {
    setSession({
      id: auth.sessionId,
      generation:
        session.generation + (session.id === undefined && session.generation === 0 ? 0 : 1),
    })
  }
  return (
    <SessionQueryProvider key={session.generation} sessionId={auth.sessionId}>
      {props.children}
    </SessionQueryProvider>
  )
}
