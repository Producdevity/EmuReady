import { auth } from '@clerk/nextjs/server'
import PcProcessedListingsClientPage from './PcProcessedListingsClientPage'

export default async function PcProcessedListingsPage() {
  await auth.protect()
  return <PcProcessedListingsClientPage />
}
