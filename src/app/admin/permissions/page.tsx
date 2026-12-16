import { auth } from '@clerk/nextjs/server'
import AdminPermissionsClientPage from './AdminPermissionsClientPage'

export default async function AdminPermissionsPage() {
  await auth.protect()
  return <AdminPermissionsClientPage />
}
