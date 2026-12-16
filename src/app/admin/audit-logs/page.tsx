import { auth } from '@clerk/nextjs/server'
import AdminAuditLogsClientPage from './AdminAuditLogsClientPage'

export default async function AdminAuditLogsPage() {
  await auth.protect()
  return <AdminAuditLogsClientPage />
}
