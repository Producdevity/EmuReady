import { auth } from '@clerk/nextjs/server'
import ProcessedListingsClientPage from './ProcessedListingsClientPage'

export default async function ProcessedListingsPage() {
  await auth.protect()
  return <ProcessedListingsClientPage />
}
