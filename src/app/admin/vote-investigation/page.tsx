import { auth } from '@clerk/nextjs/server'
import AdminVoteInvestigationClientPage from './AdminVoteInvestigationClientPage'

export default async function AdminVoteInvestigationPage() {
  await auth.protect()
  return <AdminVoteInvestigationClientPage />
}
