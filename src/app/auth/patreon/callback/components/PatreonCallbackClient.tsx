'use client'

import { useSearchParams } from 'next/navigation'
import { PatreonAttempt } from './PatreonAttempt'

export function PatreonCallbackClient() {
  const search = useSearchParams()
  const code = search.get('code')
  const state = search.get('state')
  return <PatreonAttempt key={JSON.stringify([code, state])} code={code} state={state} />
}
