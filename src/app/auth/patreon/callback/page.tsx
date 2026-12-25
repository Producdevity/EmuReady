import { type Metadata } from 'next'
import { Suspense } from 'react'
import { PatreonCallback } from './components/PatreonCallback'
import { PatreonResult } from './components/PatreonResult'

export const metadata: Metadata = { title: 'Connect Patreon' }

export default function PatreonCallbackPage() {
  return (
    <Suspense fallback={<PatreonResult status="pending" />}>
      <PatreonCallback />
    </Suspense>
  )
}
