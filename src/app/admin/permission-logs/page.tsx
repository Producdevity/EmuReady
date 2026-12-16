import { auth } from '@clerk/nextjs/server'
import AdminPermissionLogsClientPage from './AdminPermissionLogsClientPage'

export default async function AdminPermissionLogsPage() {
  await auth.protect()
  return <AdminPermissionLogsClientPage />
}
