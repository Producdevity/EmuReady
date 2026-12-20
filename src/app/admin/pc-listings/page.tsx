import { auth } from '@clerk/nextjs/server'
import AdminPcListingsClientPage from './AdminPcListingsClientPage'

export default async function AdminPcListingsPage() {
  await auth.protect()
  return <AdminPcListingsClientPage />
}
