import { auth } from '@clerk/nextjs/server'
import AdminEntitlementsClientPage from './AdminEntitlementsClientPage'

export default async function AdminEntitlementsPage() {
  await auth.protect()
  return <AdminEntitlementsClientPage />
}
