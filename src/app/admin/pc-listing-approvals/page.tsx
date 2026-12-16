import { auth } from '@clerk/nextjs/server'
import PcListingApprovalsClientPage from './PcListingApprovalsClientPage'

export default async function PcListingApprovalsPage() {
  await auth.protect()
  return <PcListingApprovalsClientPage />
}
