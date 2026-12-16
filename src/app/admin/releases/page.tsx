import { auth } from '@clerk/nextjs/server'
import AdminReleasesClientPage from './AdminReleasesClientPage'

export default async function AdminReleasesPage() {
  await auth.protect()
  return <AdminReleasesClientPage />
}
