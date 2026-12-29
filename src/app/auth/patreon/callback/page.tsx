import { type Metadata } from 'next'
import { Suspense } from 'react'
import { PatreonCallback } from './components/PatreonCallback'
import { PatreonResult } from './components/PatreonResult'

export const metadata: Metadata = {
  title: 'Connect Patreon',
  robots: { index: false },
}

export default function PatreonCallbackPage() {
  return (
    <Suspense fallback={<PatreonResult status="pending" />}>
      <PatreonCallback />
    </Suspense>
  )
}
