import { auth } from '@clerk/nextjs/server'
import AdminListingsClientPage from './AdminListingsClientPage'

export default async function AdminListingsPage() {
  await auth.protect()
  return <AdminListingsClientPage />
}
