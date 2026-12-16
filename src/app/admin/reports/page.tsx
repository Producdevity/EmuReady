import { auth } from '@clerk/nextjs/server'
import AdminReportsClientPage from './AdminReportsClientPage'

export default async function AdminReportsPage() {
  await auth.protect()
  return <AdminReportsClientPage />
}
