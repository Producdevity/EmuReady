import { auth } from '@clerk/nextjs/server'
import AdminSystemsClientPage from './AdminSystemsClientPage'

export default async function AdminSystemsPage() {
  await auth.protect()
  return <AdminSystemsClientPage />
}
