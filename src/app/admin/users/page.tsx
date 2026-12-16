import { auth } from '@clerk/nextjs/server'
import AdminUsersClientPage from './AdminUsersClientPage'

export default async function AdminUsersPage() {
  await auth.protect()
  return <AdminUsersClientPage />
}
