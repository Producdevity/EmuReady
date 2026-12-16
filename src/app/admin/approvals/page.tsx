import { auth } from '@clerk/nextjs/server'
import AdminApprovalsClientPage from './AdminApprovalsClientPage'

export default async function AdminApprovalsPage() {
  await auth.protect()
  return <AdminApprovalsClientPage />
}
