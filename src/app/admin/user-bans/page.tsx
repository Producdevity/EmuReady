import { auth } from '@clerk/nextjs/server'
import AdminUserBansClientPage from './AdminUserBansClientPage'

export default async function AdminUserBansPage() {
  await auth.protect()
  return <AdminUserBansClientPage />
}
