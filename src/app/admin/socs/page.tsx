import { auth } from '@clerk/nextjs/server'
import AdminSoCsClientPage from './AdminSoCsClientPage'

export default async function AdminSoCsPage() {
  await auth.protect()
  return <AdminSoCsClientPage />
}
