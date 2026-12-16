import { auth } from '@clerk/nextjs/server'
import AdminVerifiedDevelopersClientPage from './AdminVerifiedDevelopersClientPage'

export default async function AdminVerifiedDevelopersPage() {
  await auth.protect()
  return <AdminVerifiedDevelopersClientPage />
}
